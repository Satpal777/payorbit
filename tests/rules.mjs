import test from "node:test";
import assert from "node:assert/strict";
import {
  day,
  blank,
  cycles,
  validate,
  reminders,
  duplicate,
} from "../src/engine.ts";
const t = "2028-02-27";
const p = {
  ...blank("2028-01-31"),
  name: "Test",
  amount: 12345,
  auto: true,
  rate: "Monthly",
};
const list = (q) => cycles([q], "2028-01-01", "2028-04-01", t);
test("31st keeps anchor through leap February", () =>
  assert.deepEqual(
    list(p).map((c) => c.date),
    ["2028-01-31", "2028-02-29", "2028-03-31"],
  ));
test("month end handles short February", () =>
  assert.deepEqual(
    cycles(
      [{ ...p, date: "2027-01-03", rate: "Month-end" }],
      "2027-01-01",
      "2027-04-01",
      t,
    ).map((c) => c.date),
    ["2027-01-31", "2027-02-28", "2027-03-31"],
  ));
test("autopay past cycle", () => assert.equal(list(p)[0].status, "Auto-paid"));
test("manual only overdue", () =>
  assert.equal(list({ ...p, auto: false })[0].status, "Overdue"));
test("manual paid", () =>
  assert.equal(list({ ...p, auto: false, paid: [p.date] })[0].status, "Paid"));
test("one time only paid and never upcoming", () => {
  const c = list({ ...p, date: "2028-03-01", rate: "One-time", auto: false });
  assert.equal(c.length, 1);
  assert.equal(c[0].status, "One-time · Paid");
  assert(!c[0].open);
});
test("reminders per cycle", () => {
  const checked = { ...p, checked: ["2028-02-29"] };
  assert.equal(reminders([p], t).length, 1);
  assert.equal(reminders([checked], t).length, 0);
  assert.equal(reminders([checked], "2028-03-28").length, 1);
  assert.equal(reminders([p], "2028-03-27").length, 0);
});
test("autopay on due day", () =>
  assert.equal(reminders([p], "2028-02-29").length, 1));
test("manual never balance alert", () =>
  assert.equal(reminders([{ ...p, auto: false }], t).length, 0));
test("move exactly one cycle", () =>
  assert.deepEqual(
    list({ ...p, moves: { [p.date]: t } }).map((c) => c.date),
    [t, "2028-02-29", "2028-03-31"],
  ));
test("no retroactive charges in pause", () =>
  assert.equal(
    list({ ...p, pauses: [["2028-02-01", "2028-03-01"]] }).length,
    2,
  ));
test("duplicate warning", () =>
  assert(duplicate(p, { ...p, id: crypto.randomUUID() })));
test("block card-like strings", () =>
  assert.throws(() =>
    validate({ budget: 1, items: [{ ...p, notes: "1234 5678 9012 3456" }] }),
  ));
test("15 day cadence", () =>
  assert.equal(list({ ...p, rate: "Every 15 days" })[1].date, day(p.date, 15)));
