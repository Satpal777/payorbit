import test from "node:test";
import assert from "node:assert/strict";
import {
  createCipheriv,
  generateKeyPairSync,
  sign,
  randomBytes,
} from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../src/worker.ts";
import { blank } from "../src/engine.ts";
// Let Clerk use the mocked fetch for key discovery in this isolated test process.
process.env.NODE_ENV = "test";
const origin = "https://payorbit.example";
const req = (token, body) =>
  new Request(origin + "/api/book", {
    headers: { authorization: "Bearer " + token, origin },
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
  });
test("anonymous denied", async () =>
  assert.equal((await worker.fetch(req(""), {})).status, 403));
test("authorized read/write, encrypted at rest, conflict, wrong user denied", async (t) => {
  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("migrations/0001.sql", "utf8"));
  const env = {
    DB: {
      batch: async (statements) => statements.map((st) => st.run()),
      prepare: (sql) => ({
        bind: (...args) => ({
          run: () => ({ meta: db.prepare(sql).run(...args) }),
          first: () => db.prepare(sql).get(...args),
        }),
      }),
    },
    APP_ORIGIN: origin,
    CLERK_SECRET_KEY: randomBytes(24).toString("hex"),
    OWNER_ID: "user_fake",
    VAULT_KEY: randomBytes(32).toString("base64"),
  };
  const time = Math.floor(Date.now() / 1000);
  function tokenFor(sub) {
    const data = [
      { cat: "cl_B7d4PD111AAA", alg: "RS256", kid: "local", typ: "JWT" },
      {
        sub,
        azp: origin,
        sid: "test",
        iss: "https://test.clerk.accounts.dev",
        iat: time,
        nbf: time - 5,
        exp: time + 120,
      },
    ]
      .map((x) => Buffer.from(JSON.stringify(x)).toString("base64url"))
      .join(".");
    return (
      data +
      "." +
      sign("RSA-SHA256", Buffer.from(data), privateKey).toString("base64url")
    );
  }
  const jwt = tokenFor(env.OWNER_ID);
  let lookup;
  let status = "pending",
    verified = true,
    banned = false;

  t.mock.method(globalThis, "fetch", async (input, init) => {
    const request = new Request(input, init);
    lookup = [request.url, request.headers.get("authorization")];
    const url = new URL(request.url);
    if (url.pathname.includes("/users/")) {
      const id = url.pathname.split("/").at(-1);
      return Response.json({
        object: "user",
        phone_numbers: [],
        external_accounts: [],
        web3_wallets: [],
        saml_accounts: [],
        enterprise_accounts: [],
        passkeys: [],
        id,
        banned,
        locked: false,
        primary_email_address_id: "em_test",
        email_addresses: [
          {
            object: "email_address",
            linked_to: [],
            id: "em_test",
            email_address: id + "@example.com",
            verification: { status: verified ? "verified" : "unverified" },
          },
        ],
      });
    }
    if (url.pathname.includes("waitlist")) {
      const email_address = url.searchParams.get("query");
      return Response.json({
        data: [
          { object: "waitlist_entry", id: "wl_test", status, email_address },
        ],
        total_count: 1,
      });
    }
    return Response.json({
      keys: [
        {
          ...publicKey.export({ format: "jwk" }),
          kid: "local",
          alg: "RS256",
          use: "sig",
        },
      ],
    });
  });
  const book = {
    budget: 5000,
    items: [{ ...blank(), amount: 100, name: "SyntheticRecord" }],
  };
  const post = () => worker.fetch(req(jwt, { book, rev: 0 }), env);
  assert.equal((await post()).status, 200);
  assert.deepEqual(lookup, [
    "https://api.clerk.com/v1/jwks",
    "Bearer " + env.CLERK_SECRET_KEY,
  ]);
  for (const override of [
    { CLERK_SECRET_KEY: "" },
    { OWNER_ID: "" },
    { APP_ORIGIN: "https://other.example" },
  ]) {
    assert.equal(
      (await worker.fetch(req(jwt), { ...env, ...override })).status,
      403,
    );
  }
  assert(
    !Buffer.from(db.prepare("SELECT data FROM vault").get().data).includes(
      "SyntheticRecord",
    ),
  );
  assert.equal((await post()).status, 409);
  assert.deepEqual(
    (await (await worker.fetch(req(jwt), env)).json()).book,
    book,
  );
  assert.equal(
    (await worker.fetch(req(jwt), { ...env, OWNER_ID: "other" })).status,
    403,
  );
  const input = { text: "Fuel 100", consent: true };
  let calls = 0;
  const assist = (body, override = {}, path = "drafts") =>
    worker.fetch(
      new Request(origin + "/api/" + path, {
        method: "POST",
        headers: {
          origin,
          authorization: "Bearer " + jwt,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      }),
      {
        ...env,
        DB: undefined,
        AI_LIMIT: { limit: async () => ({ success: true }) },
        AI: {
          run: async (model, options) => {
            calls++;
            assert.equal(options.messages[1].content, input.text);
            assert(!JSON.stringify(options).includes("SyntheticRecord"));
            return {
              response: {
                items: [
                  {
                    name: "Fuel",
                    amount: 100,
                    date: "2027-01-01",
                    currency: "INR",
                    rate: "One-time",
                    method: "",
                    category: "Travel",
                    auto: false,
                  },
                ],
              },
            };
          },
        },
        ...override,
      },
    );
  assert.equal((await assist(input, { OWNER_ID: "other" })).status, 403);
  assert.equal((await assist({ ...input, consent: false })).status, 400);
  assert.equal((await assist({ ...input, text: "CVV 555" })).status, 400);
  assert.equal(
    (
      await assist(input, {
        AI_LIMIT: { limit: async () => ({ success: false }) },
      })
    ).status,
    429,
  );
  assert.equal((await assist(input, { AI: undefined })).status, 503);
  assert.equal((await assist(input, { AI_LIMIT: undefined })).status, 500);
  assert.equal(
    (
      await assist(input, {
        AI: { run: async () => ({ response: { items: [] } }) },
      })
    ).status,
    422,
  );
  const rejected = await assist(input, {
    AI: {
      run: async () => {
        throw Error("synthetic private details");
      },
    },
  });
  assert.equal(rejected.status, 502);
  assert.equal(await rejected.text(), "AI request failed");
  assert.equal(calls, 0);
  const draftResponse = await assist(input);
  assert.equal(draftResponse.status, 200);
  assert.match(draftResponse.headers.get("Cache-Control"), /no-store/);
  assert.equal((await draftResponse.json()).items[0].amount, 10000);
  assert.equal(calls, 1);

  const beta = (body, override = {}) => assist(body, override, "assist");
  assert.equal((await beta(input, { OWNER_ID: "other" })).status, 403);
  assert.equal((await beta({ ...input, consent: false })).status, 400);
  assert.equal((await beta({ ...input, text: "OTP 123" })).status, 400);
  assert.equal(
    (
      await beta(input, {
        AI_LIMIT: { limit: async () => ({ success: false }) },
      })
    ).status,
    429,
  );
  const reply = await beta(
    { text: "Fuel 100 card 4111 1111 1111 1111", consent: true },
    {
      AI: {
        run: async (_model, opts) => {
          assert(!JSON.stringify(opts).includes("4111"));
          assert(!JSON.stringify(opts).includes("SyntheticRecord"));
          return {
            response: {
              items: [
                {
                  name: "Fuel",
                  amount: 100,
                  currency: "INR",
                  date: "",
                  rate: "",
                  category: "Travel",
                  mode: "",
                  method: "",
                  flag: "no",
                  notes: "",
                },
              ],
            },
          };
        },
      },
    },
  );
  assert.equal(reply.status, 200);
  assert.equal((await reply.json()).items[0].date, "");

  await t.test(
    "only completed and verified friends receive an isolated vault",
    async () => {
      const user = tokenFor("user_friend"),
        other = tokenFor("user_second");
      const access = (body) => worker.fetch(req(user, body), env);
      for (status of ["pending", "invited", "rejected"])
        assert.equal((await access()).status, 403);
      status = "completed";
      verified = false;
      assert.equal((await access()).status, 403);
      verified = true;
      const initial = await access();
      assert.equal(initial.status, 200);
      assert.deepEqual((await initial.json()).book.items, []);
      const mine = {
        budget: 6000,
        items: [{ ...blank(), amount: 800, name: "ExampleFriend" }],
      };
      assert.equal(
        (await access({ book: mine, rev: 0, owner: env.OWNER_ID })).status,
        200,
      );
      assert.deepEqual((await (await access()).json()).book, mine);
      assert.deepEqual(
        (await (await worker.fetch(req(jwt), env)).json()).book,
        book,
      );
      assert.deepEqual(
        (await (await worker.fetch(req(other), env)).json()).book.items,
        [],
      );
      assert.equal((await access({ book: mine, rev: 1 })).status, 200);
      const mismatch = req(user);
      mismatch.headers.set("X-PayOrbit-Account", env.OWNER_ID);
      assert.equal((await worker.fetch(mismatch, env)).status, 403);
      const row = (id) =>
        db.prepare("SELECT data FROM vault WHERE id=?").get(id)?.data;
      const id = "user_friend:book";
      assert(!Buffer.from(row(id)).includes("ExampleFriend"));
      const iv = randomBytes(12);
      const cipher = createCipheriv(
        "aes-256-gcm",
        Buffer.from(env.VAULT_KEY, "base64"),
        iv,
      );
      cipher.setAAD(Buffer.from(env.OWNER_ID + "/" + id));
      const old = Buffer.concat([
        iv,
        cipher.update(JSON.stringify(mine)),
        cipher.final(),
        cipher.getAuthTag(),
      ]);
      const replace = (data) =>
        db.prepare("UPDATE vault SET data=? WHERE id=?").run(data, id);
      replace(old);
      const loaded = await (await access()).json();
      assert.deepEqual(loaded.book, mine);
      assert.equal(loaded.rev, 2);
      const migrated = Buffer.from(row(id));
      assert.equal(migrated.subarray(0, 10).toString(), "PayOrbit2:");
      replace(row("book"));
      assert.equal((await access()).status, 500);
      replace(migrated);
      assert.deepEqual((await (await access()).json()).book, mine);
      const push = (tok, b) =>
        worker.fetch(new Request(origin + "/api/push", req(tok, b)), env);
      const sub = {
        endpoint: "https://fcm.googleapis.com/example",
        keys: { auth: "test", p256dh: "test" },
      };
      const first = await (
        await push(jwt, { subscription: sub, details: true })
      ).json();
      assert(first.binding);
      assert(!Buffer.from(row("push")).includes(sub.endpoint));
      const second = await (await push(user, { subscription: sub })).json();
      assert(second.binding && first.binding !== second.binding);
      assert.equal(row("push"), undefined);
      assert(row("user_friend:push"));
      const slots = () =>
        db
          .prepare("SELECT data FROM vault WHERE id LIKE 'device:%'")
          .all()
          .map((r) => r.data);
      assert.deepEqual(slots(), ["user_friend:push"]);
      assert.equal(
        (
          await push(user, {
            subscription: { ...sub, endpoint: sub.endpoint + "2" },
          })
        ).status,
        200,
      );
      assert.deepEqual(slots(), ["user_friend:push"]);
      assert.equal((await push(jwt, { disable: true })).status, 200);
      assert(row("user_friend:push"));
      assert.equal((await push(user, { disable: true })).status, 200);
      assert.equal(row("user_friend:push"), undefined);
      assert.deepEqual(slots(), []);
      banned = true;
      assert.equal((await access()).status, 403);
      banned = false;
      status = "rejected";
      assert.equal((await access()).status, 403);
    },
  );
});
