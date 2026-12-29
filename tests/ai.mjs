import test from "node:test";
import assert from "node:assert/strict";
import { checkDescription, drafts, extract } from "../src/ai.ts";
import { cycles, duplicate, reminders } from "../src/engine.ts";
const row = {
  name: "Fuel",
  amount: 350.55,
  currency: "INR",
  date: "2028-02-15",
  category: "Travel",
  method: "UPI",
  rate: "One-time",
  auto: true,
};
test("AI input screening rejects common sensitive details before inference", () => {
  for (const text of [
    "",
    "a".repeat(601),
    "1234 5678 9123 4567",
    "OTP 555",
    "UPI PIN 222",
    "a@bank",
    "પિન 123",
    "पासवर्ड 123",
    "१२३४५६७८९०१२",
    null,
  ])
    assert.throws(() => checkDescription(text));
  assert.equal(checkDescription(" Aaje petrol ₹500 "), "Aaje petrol ₹500");
});
test("AI drafts get fresh identities, paise, no flags or stored history", () => {
  const items = drafts(JSON.stringify({ items: [row, row] }));
  assert(duplicate(...items));
  const p = items[0];
  assert.equal(p.amount, 35055);
  assert.equal(p.auto, false);
  assert.equal(p.flag, false);
  assert.equal(reminders(items, row.date).length, 0);
  assert.equal(
    cycles([p], "2028-01-01", "2029-01-01", "2028-04-10")[0].status,
    "One-time · Paid",
  );
});
test("AI month end follows the leap calendar and autopay status", () => {
  const [p] = drafts({ items: [{ ...row, rate: "Month-end" }] });
  assert.equal(p.date, "2028-02-29");
  assert.deepEqual(
    cycles([p], "2028-02-01", "2028-04-01", "2028-04-02").map((c) => [
      c.date,
      c.status,
    ]),
    [
      ["2028-02-29", "Auto-paid"],
      ["2028-03-31", "Auto-paid"],
    ],
  );
});
test("AI rejects malformed or excessive batches without partial saves", () => {
  for (const bad of [
    { name: "" },
    { flag: true },
    { id: "fake" },
    { method: "PIN 1234" },
    { amount: 1.234 },
    { amount: -2 },
    { auto: "false" },
    { date: "2027-02-29" },
    { rate: "Sometimes" },
    { category: "unknown" },
    { currency: "XYZ" },
  ])
    assert.throws(() => drafts({ items: [row, { ...row, ...bad }] }));
  for (const value of [
    null,
    "bad",
    {},
    { items: [] },
    { items: Array(7).fill(row) },
  ])
    assert.throws(() => drafts(value));
});
test("Workers AI accepts structured and string responses", async () => {
  for (const response of [{ items: [row] }, JSON.stringify({ items: [row] })]) {
    assert.equal(
      (await extract({ run: async () => ({ response }) }, "Fuel 350.55"))[0]
        .name,
      "Fuel",
    );
  }
});
test("accepts schedule spelling variants and missing method without changing cadence", () => {
  const [a, b] = drafts({
    items: [
      { ...row, rate: "monthly", method: null },
      { ...row, rate: "every15days", method: undefined },
    ],
  });
  assert.equal(a.rate, "Monthly");
  assert.equal(b.rate, "Every 15 days");
  assert.equal(b.method, "");
  assert.equal(cycles([b], "2028-02-16", "2028-03-05")[0].date, "2028-03-01");
  assert.throws(() => drafts({ items: [{ ...row, rate: "fortnightly" }] }));
});
import { localDrafts } from "../src/localDrafts.ts";
test("formatted local batches preserve numbers in names and recurring dates", () => {
  const rows = localDrafts(
    "Music ₹199 monthly autopay from 2027-01-06\nFund SIP 2 ₹1234 every 15 days autopay from 2027-01-24",
  );
  assert.deepEqual(
    rows.map((p) => [p.name, p.amount, p.auto, p.flag]),
    [
      ["Music", 19900, true, false],
      ["Fund SIP 2", 123400, true, false],
    ],
  );
  assert.deepEqual(
    cycles(rows, "2027-02-01", "2027-02-10").map((c) => c.date),
    ["2027-02-06", "2027-02-08"],
  );
  assert.equal(localDrafts("Spent ₹100 on petrol today")[0].name, "petrol");
  assert.equal(localDrafts("Tea ₹30 today\nMissing details"), null);
  assert.equal(localDrafts("Fund ₹90 monthly autopay"), null);
});
test("AI parser accepts equivalent formats but rejects impossible amounts", () => {
  const response = JSON.stringify([
    { ...row, amount: "350.55", currency: "inr", category: "travel" },
  ]);
  assert.equal(drafts("```json\n" + response + "\n```")[0].amount, 35055);
  assert.throws(() => drafts([{ ...row, amount: "3e4" }]));
});
test("model failures expose only a fixed issue identifier", async () => {
  for (const [response, reason] of [
    [{ items: [] }, "empty"],
    ["bad", "format"],
    [{ items: [{ ...row, auto: "false" }] }, "invalid"],
  ]) {
    await assert.rejects(
      extract({ run: async () => ({ response }) }, "Tea"),
      (e) => e.reason === reason && e.message === reason,
    );
  }
});
