import { candidate, converse, sanitize } from "./assistant.ts";
import { checkDescription, extract, DraftFormatError } from "./ai.ts";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createClerkClient, verifyToken } from "@clerk/backend";
import {
  buildPushPayload,
  type PushSubscription,
} from "@block65/webcrypto-web-push";
import { now, reminders, validate, type Book } from "./engine.ts";
interface Env {
  AI: Ai;
  AI_LIMIT: RateLimit;
  DB: D1Database;
  OWNER_ID: string;
  CLERK_SECRET_KEY: string;
  APP_ORIGIN: string;
  VAULT_KEY: string;
  VAPID_PUBLIC_KEY: string;
  VAPID_PRIVATE_KEY: string;
  VAPID_SUBJECT: string;
  PUSH: Queue<string>;
}
const enc = new TextEncoder();
function key(env: Env) {
  const bytes = Uint8Array.from(atob(env.VAULT_KEY), (x) => x.charCodeAt(0));
  if (bytes.length !== 32) throw Error("Vault locked");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}
function params(env: Env, id: string, iv: Uint8Array<ArrayBuffer>) {
  return {
    name: "AES-GCM",
    iv,
    additionalData: enc.encode(env.OWNER_ID + "/" + id),
  };
}
async function seal(env: Env, id: string, data: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const raw = await crypto.subtle.encrypt(
    params(env, id, iv),
    await key(env),
    enc.encode(JSON.stringify(data)),
  );
  const blob = new Uint8Array(12 + raw.byteLength);
  blob.set(iv);
  blob.set(new Uint8Array(raw), 12);
  return blob.buffer;
}
async function read<T>(env: Env, id: string) {
  const r = await env.DB.prepare("SELECT data, rev FROM vault WHERE id=?")
    .bind(id)
    .first<{ data: number[]; rev: number }>();
  if (!r) return null;
  const blob = new Uint8Array(r.data);
  const plain = await crypto.subtle.decrypt(
    params(env, id, blob.slice(0, 12)),
    await key(env),
    blob.slice(12),
  );
  return { data: JSON.parse(new TextDecoder().decode(plain)) as T, rev: r.rev };
}
// Keep the original owner keys and authenticated encryption context intact.
function scope(env: Env, user: string) {
  if (!/^user_[a-zA-Z0-9]+$/.test(user)) throw Error("Invalid account");
  return user === env.OWNER_ID ? "" : user + ":";
}
async function approved(env: Env, user: string) {
  if (user === env.OWNER_ID) return true;
  try {
    const clerk = createClerkClient({ secretKey: env.CLERK_SECRET_KEY });
    const account = await clerk.users.getUser(user);
    const email = account.primaryEmailAddress;
    if (
      account.id !== user ||
      account.banned ||
      account.locked ||
      email?.verification?.status !== "verified"
    )
      return false;
    const entries = await clerk.waitlistEntries.list({
      query: email.emailAddress,
      status: "completed",
    });
    return entries.data.some(
      (e) =>
        e.status === "completed" &&
        e.emailAddress.toLowerCase() === email.emailAddress.toLowerCase(),
    );
  } catch {
    return false;
  }
}
const app = new Hono<{ Bindings: Env; Variables: { prefix: string } }>();
app.onError((_, c) => c.text("Request failed", 500));
app.use("/api/*", async (c, next) => {
  c.header("Cache-Control", "private, no-store");
  const { APP_ORIGIN, CLERK_SECRET_KEY, OWNER_ID } = c.env;
  const token = c.req.header("Authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (
    !token ||
    !APP_ORIGIN ||
    !CLERK_SECRET_KEY ||
    !OWNER_ID ||
    new URL(c.req.url).origin !== APP_ORIGIN ||
    (c.req.method === "POST" && c.req.header("Origin") !== APP_ORIGIN)
  )
    return c.text("Denied", 403);
  const payload = await verifyToken(token, {
    secretKey: CLERK_SECRET_KEY,
    authorizedParties: [APP_ORIGIN],
  }).catch(() => null);
  if (!payload || !payload.sub || payload.azp !== APP_ORIGIN || !payload.sid)
    return c.text("Denied", 403);
  if (!(await approved(c.env, payload.sub))) return c.text("Denied", 403);
  c.set("prefix", scope(c.env, payload.sub));
  await next();
});
app.use("/api/*", bodyLimit({ maxSize: 400000 }));
app.post("/api/drafts", bodyLimit({ maxSize: 4096 }), async (c) => {
  if (!c.req.header("Content-Type")?.startsWith("application/json"))
    return c.text("Invalid request", 415);
  let text: string;
  try {
    const body = await c.req.json<{ consent?: boolean; text?: unknown }>();
    if (body?.consent !== true) return c.text("Consent required", 400);
    text = checkDescription(body.text);
  } catch {
    return c.text("Check the description", 400);
  }
  try {
    if (
      !(await c.env.AI_LIMIT.limit({ key: c.get("prefix") || "owner" })).success
    )
      return c.text("Try again later", 429);
  } catch {
    return c.text("Request limiter unavailable", 500);
  }
  if (!c.env.AI) return c.text("AI binding unavailable", 503);
  try {
    const items = await extract(c.env.AI, text);
    return c.json({ items });
  } catch (error) {
    if (error instanceof DraftFormatError)
      c.header("X-Draft-Issue", error.reason);
    return error instanceof DraftFormatError
      ? c.text("Invalid model output", 422)
      : c.text("AI request failed", 502);
  }
});
app.post("/api/assist", bodyLimit({ maxSize: 24000 }), async (c) => {
  if (!c.req.header("Content-Type")?.startsWith("application/json"))
    return c.text("Invalid request", 415);
  let text: string, focus;
  try {
    const body = await c.req.json<{
      consent?: boolean;
      text?: unknown;
      focus?: unknown;
    }>();
    if (body?.consent !== true) return c.text("Consent required", 400);
    text = sanitize(body.text).text;
    focus = body.focus == null ? undefined : candidate(body.focus);
  } catch {
    return c.text("Remove sensitive details and check the message", 400);
  }
  try {
    if (
      !(await c.env.AI_LIMIT.limit({ key: c.get("prefix") || "owner" })).success
    )
      return c.text("Try again later", 429);
  } catch {
    return c.text("Request limiter unavailable", 500);
  }
  if (!c.env.AI) return c.text("AI unavailable", 503);
  try {
    return c.json({ items: await converse(c.env.AI, text, focus) });
  } catch {
    return c.text("Could not prepare drafts", 422);
  }
});
app.get("/api/book", async (c) => {
  const r = await read<Book>(c.env, c.get("prefix") + "book");
  return c.json({
    rev: r?.rev ?? 0,
    book: r?.data ?? { items: [], budget: 5000000 },
  });
});
app.post("/api/book", async (c) => {
  const { book, rev } = await c.req.json<{ book: Book; rev: number }>();
  try {
    validate(book);
  } catch {
    return c.text("Invalid input", 400);
  }
  const id = c.get("prefix") + "book";
  const data = await seal(c.env, id, book);
  const stmt =
    rev === 0
      ? c.env.DB.prepare("INSERT OR IGNORE INTO vault VALUES (?,?,1)").bind(
          id,
          data,
        )
      : c.env.DB.prepare(
          "UPDATE vault SET data=?, rev=rev+1 WHERE id=? AND rev=?",
        ).bind(data, id, rev);
  if (!(await stmt.run()).meta.changes) return c.text("Conflict", 409);
  return c.json({ rev: rev + 1 });
});
app.post("/api/push", async (c) => {
  const sub = await c.req.json<PushSubscription>();
  const u = new URL(sub.endpoint);
  if (
    u.protocol !== "https:" ||
    u.port ||
    ![
      "web.push.apple.com",
      "fcm.googleapis.com",
      "updates.push.services.mozilla.com",
    ].includes(u.hostname) ||
    !sub.keys?.auth ||
    !sub.keys.p256dh
  )
    return c.text("Unsupported push service", 400);
  const id = c.get("prefix") + "push";
  await c.env.DB.prepare("INSERT OR REPLACE INTO vault VALUES (?,?,1)")
    .bind(id, await seal(c.env, id, sub))
    .run();
  return c.json({ ok: true });
});
async function deliver(env: Env, message: string) {
  const [date, user = env.OWNER_ID] = message.split("|");
  if (date !== now() || !(await approved(env, user))) return;
  const prefix = scope(env, user);
  const deliveryKey = prefix + date;
  const sub = await read<PushSubscription>(env, prefix + "push");
  if (!sub) return;
  const items = (await read<Book>(env, prefix + "book"))?.data.items ?? [];
  const due = reminders(items, date);
  if (!due.length) return;
  const body =
    due
      .map(
        ({ p, date }) =>
          p.name + " · " + p.currency + " " + p.amount / 100 + " · " + date,
      )
      .join("\n")
      .slice(0, 900) + "\nCheck your balance and tap Checked in PayOrbit.";
  const payload = await buildPushPayload(
    { data: JSON.stringify({ date, body }), options: { ttl: 3600 } },
    sub.data,
    {
      subject: env.VAPID_SUBJECT,
      publicKey: env.VAPID_PUBLIC_KEY,
      privateKey: env.VAPID_PRIVATE_KEY,
    },
  );
  const claimed = await env.DB.prepare(
    "INSERT INTO delivery(day,claimed) VALUES (?,unixepoch()) ON CONFLICT(day) DO UPDATE SET claimed=unixepoch() WHERE sent=0 AND claimed<unixepoch()-120",
  )
    .bind(deliveryKey)
    .run();
  if (!claimed.meta.changes) return;
  let response;
  try {
    response = await fetch(sub.data.endpoint, {
      ...payload,
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Error("Push rejected");
  } catch {
    await env.DB.prepare("DELETE FROM delivery WHERE day=? AND sent=0")
      .bind(deliveryKey)
      .run();
    throw Error("Push error");
  }
  await env.DB.prepare("UPDATE delivery SET sent=1 WHERE day=?")
    .bind(deliveryKey)
    .run();
}
export default {
  fetch: app.fetch,
  async scheduled(_: ScheduledController, env: Env) {
    const date = now();
    await env.PUSH.send(date);
    const { results } = await env.DB.prepare(
      "SELECT id FROM vault WHERE id LIKE '%:push'",
    ).all<{ id: string }>();
    for (const { id } of results) {
      const user = id.slice(0, -5);
      if (/^user_[a-zA-Z0-9]+$/.test(user))
        await env.PUSH.send(date + "|" + user);
    }
  },
  async queue(batch: MessageBatch<string>, env: Env) {
    for (const msg of batch.messages) {
      try {
        await deliver(env, msg.body);
        msg.ack();
      } catch {
        msg.retry({ delaySeconds: 180 });
      }
    }
  },
};
