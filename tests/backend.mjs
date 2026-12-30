import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign, randomBytes } from "node:crypto";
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
  const data = [
    { cat: "cl_B7d4PD111AAA", alg: "RS256", kid: "local", typ: "JWT" },
    {
      sub: env.OWNER_ID,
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
  const jwt =
    data +
    "." +
    sign("RSA-SHA256", Buffer.from(data), privateKey).toString("base64url");
  let lookup;
  t.mock.method(globalThis, "fetch", async (input, init) => {
    const request = new Request(input, init);
    lookup = [request.url, request.headers.get("authorization")];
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
});
