import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
test("push ignores detached or stale accounts and requires fresh preview consent", async () => {
  const handlers = {},
    shown = [];
  let record;
  vm.runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self: {
      addEventListener: (event, cb) => (handlers[event] = cb),
      registration: {
        showNotification: async (_, obj) => shown.push(obj.body),
      },
    },
    caches: {
      open: async () => ({
        match: async () => record && { json: async () => record },
      }),
    },
  });
  async function push(binding, details = true) {
    let work;
    handlers.push({
      data: { json: () => ({ binding, body: "Example payment", details }) },
      waitUntil: (p) => (work = p),
    });
    await work;
  }
  await push("a");
  record = { binding: "b", until: Date.now() + 10000, details: false };
  await push("a");
  await push(undefined);
  assert.deepEqual(shown, []);
  await push("b");
  record.details = true;
  await push("b", false);
  await push("b");
  record.until = 0;
  await push("b");
  const generic = "Check your balance in PayOrbit.";
  assert.deepEqual(shown, [generic, generic, "Example payment", generic]);
});
