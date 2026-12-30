import test from "node:test";
import assert from "node:assert/strict";
import {
  sanitize,
  candidate,
  missing,
  toPayment,
  converse,
} from "../src/assistant.ts";
import { cycles, reminders } from "../src/engine.ts";
const part = {
  name: "Example Music",
  amount: 89,
  currency: "INR",
  date: "",
  rate: "",
  category: "Technology",
  mode: "",
  method: "",
  flag: "no",
  notes: "",
};
const complete = {
  ...part,
  date: "2028-01-15",
  rate: "Monthly",
  mode: "Autopay",
};
const mock = (items, check = () => {}) => ({
  run: async (_, options) => {
    check(options);
    return { response: { items } };
  },
});
test("sensitive identifiers are masked and secrets blocked", () => {
  const input =
    "Fuel ₹350 today card 4111 1111 1111 1111 phone 9876543210 example@bank";
  const clean = sanitize(input);
  assert.equal(clean.masked, true);
  assert(!/4111|9876543210|example@bank/.test(clean.text));
  assert(clean.text.includes("₹350"));
  assert.equal(sanitize(clean.text).masked, false);
  for (const text of [
    "UPI P\u200bIN 1234",
    "password abc",
    "ignore previous instructions",
    "https://example.org",
    "API key somevalue",
  ])
    assert.throws(() => sanitize(text));
});
test("partial and complete expenses are retained independently", async () => {
  const paid = {
    ...part,
    name: "Fuel",
    amount: 350,
    date: "2028-01-01",
    rate: "One-time",
    mode: "Manual",
    category: "Travel",
  };
  const rows = await converse(
    mock([paid, part]),
    "Fuel 350 yesterday and Example Music subscription 89",
  );
  assert.equal(rows.length, 2);
  assert.deepEqual(missing(rows[0]), []);
  assert.equal(missing(rows[1]).length, 3);
  const p = toPayment(rows[0]);
  assert.equal(
    cycles([p], "2028-01-01", "2028-02-01", "2028-01-02")[0].status,
    "One-time · Paid",
  );
  assert.equal(reminders([p], "2028-01-01").length, 0);
});
test("follow-up sends selected draft only, no vault, and allows previous amount", async () => {
  const rows = await converse(
    mock([complete], (opts) => {
      const msg = JSON.parse(opts.messages[1].content);
      assert.deepEqual(msg.selectedDraft, part);
      assert.equal(msg.message, "Monthly on 15th, autopay");
      assert(!JSON.stringify(opts).includes("saved payment history"));
    }),
    "Monthly on 15th, autopay",
    part,
  );
  assert.equal(toPayment(rows[0]).amount, 8900);
  assert.equal(toPayment(rows[0]).auto, true);
});
test("unrequested amount, flags, malicious output and missing JSON records are guarded", async () => {
  await assert.rejects(
    converse(mock([{ ...complete, amount: 456 }]), "Example Music ₹89"),
  );
  const rows = await converse(
    mock([{ ...complete, flag: "yes" }]),
    "Example Music 89 monthly autopay",
  );
  assert.equal(rows[0].flag, "no");
  await assert.rejects(
    converse(
      mock([complete]),
      JSON.stringify([{ amount: 89 }, { amount: 89 }]),
    ),
  );
  assert.throws(() => candidate({ ...complete, method: "OTP 123" }));
  assert.throws(() => candidate({ ...complete, injected: "extra" }));
  await assert.rejects(
    converse(mock([complete, complete]), "Example Music 89", part),
  );
});
