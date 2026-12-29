import test from "node:test";
import assert from "node:assert/strict";
import { jsonDrafts } from "../src/jsonEntry.ts";
import { cycles, reminders } from "../src/engine.ts";
const plan = {
  name: "Example plan",
  amount: 84.5,
  currency: "INR",
  type: "autopay",
  recurrence: "monthly",
  date: "12th",
  lastPaid: "2028-01-12",
  nextDue: "2028-02-12",
  category: "Subscription",
  method: null,
  remind: false,
  earlyReminderDays: null,
  notes: null,
};
const fortnight = {
  ...plan,
  date: "from 2028-01-20",
  recurrence: "every15days",
  lastPaid: "2028-01-20",
  nextDue: "2028-02-04",
  remind: true,
  category: "Investment",
};
const end = {
  ...plan,
  date: "last day of month",
  recurrence: "monthlyMonthEnd",
  lastPaid: null,
  nextDue: "2028-01-31",
  earlyReminderDays: 3,
  category: "EMI",
  notes: "Check balance",
};
const trip = {
  ...plan,
  date: "2028-01-02",
  lastPaid: "2028-01-02",
  nextDue: null,
  recurrence: "once",
  type: "one-time expense paid",
  category: "Transport",
};
test("local structured entry accepts multiline arrays with distinct plans and completed expenses", () => {
  const records = [
    plan,
    fortnight,
    { ...fortnight, name: "Second plan" },
    end,
    trip,
    { ...trip, category: "Shopping" },
  ];
  for (const space of [0, 2]) {
    const items = jsonDrafts(JSON.stringify(records, null, space), 24);
    assert.equal(new Set(items.map((p) => p.id)).size, 6);
    assert.equal(items[0].amount, 8450);
    assert.equal(items[0].category, "Technology");
    assert.equal(items[4].category, "Travel");
    assert.deepEqual(
      items.map((p) => p.flag),
      [false, true, true, false, false, false],
    );
    assert.deepEqual(
      reminders(items, "2028-01-28").map((c) => c.date),
      ["2028-01-31"],
    );
    const events = cycles(items, "2028-01-01", "2028-03-01", "2028-02-01");
    assert.equal(
      events.filter((c) => c.status === "One-time · Paid").length,
      2,
    );
    assert.equal(events.filter((c) => c.status === "Auto-paid").length, 4);
    assert.deepEqual(
      events.filter((c) => c.p === items[3]).map((c) => c.date),
      ["2028-01-31", "2028-02-29"],
    );
  }
});
test("bad records reject the whole paste with a row number", () => {
  for (const change of [
    { amount: -2 },
    { nextDue: "2028-02-13" },
    { notes: "OTP 123" },
    { id: "injected" },
    { remind: "false" },
    { type: "unknown" },
    { date: "13th" },
  ]) {
    assert.throws(
      () => jsonDrafts(JSON.stringify([plan, { ...plan, ...change }]), 24),
      /Payment 2/,
    );
  }
  assert.throws(() => jsonDrafts("[", 24), /Invalid JSON/);
  assert.throws(() => jsonDrafts(JSON.stringify([plan, plan]), 1));
});
