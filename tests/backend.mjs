import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, sign, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import worker from "../src/worker.ts";
import { blank } from "../src/engine.ts";
const origin = "https://payorbit.example";
const req = (token, body) =>
  new Request(origin + "/api/book", {
    headers: { authorization: "Bearer " + token, origin },
    method: body ? "POST" : "GET",
    body: JSON.stringify(body),
  });
test("anonymous denied", async () =>
  assert.equal((await worker.fetch(req(""), {})).status, 403));
test("authorized read/write, encrypted at rest, conflict, wrong user denied", async () => {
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
    CLERK_JWT_KEY: publicKey.export({ type: "spki", format: "pem" }),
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
  const book = {
    budget: 5000,
    items: [{ ...blank(), amount: 100, name: "SyntheticRecord" }],
  };
  const post = () => worker.fetch(req(jwt, { book, rev: 0 }), env);
  assert.equal((await post()).status, 200);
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
});
