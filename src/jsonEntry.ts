import { checkDescription } from "./ai.ts";
import {
  blank,
  categories,
  cycles,
  day,
  month,
  rates,
  validDate,
  validate,
} from "./engine.ts";

export const looksLikeJson = (text: string) =>
  /^\s*(?:\[|\{|\x60{3})/.test(text);
const allowed = new Set([
  "name",
  "amount",
  "currency",
  "type",
  "recurrence",
  "date",
  "lastPaid",
  "nextDue",
  "category",
  "method",
  "remind",
  "earlyReminderDays",
  "notes",
]);
function label(value: unknown) {
  if (typeof value !== "string") throw Error("Expected a text label.");
  return checkDescription(value);
}
function isoDate(value: unknown) {
  if (value == null) return "";
  if (typeof value !== "string" || !validDate(value))
    throw Error("Use YYYY-MM-DD for payment dates.");
  return value;
}
function parseRecord(value: unknown) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).some((k) => !allowed.has(k))
  )
    throw Error("Expected a payment object with supported fields.");
  const r = value as Record<string, unknown>;
  const p = blank();
  p.name = label(r.name);
  if (
    !["string", "number"].includes(typeof r.amount) ||
    !/^\d+(?:\.\d{1,2})?$/.test(String(r.amount))
  )
    throw Error("Use a positive amount with up to two decimals.");
  p.amount = Math.round(Number(r.amount) * 100);
  p.currency = label(r.currency ?? "INR").toUpperCase();
  const key = label(r.recurrence).toLowerCase().replace(/[ _-]/g, "");
  const rate =
    key === "once"
      ? "One-time"
      : key === "monthlymonthend"
        ? "Month-end"
        : rates.find((v) => v.toLowerCase().replace(/[ -]/g, "") === key);
  if (!rate) throw Error("Unsupported recurrence.");
  p.rate = rate;
  const once = rate === "One-time";
  const type = label(r.type).toLowerCase();
  if (
    !(
      once
        ? ["one-time expense paid", "one-time", "once"]
        : ["autopay", "manual"]
    ).includes(type)
  )
    throw Error("Check type against recurrence.");
  p.auto = type === "autopay";
  if (r.remind != null && typeof r.remind !== "boolean")
    throw Error("Use true or false for remind.");
  p.flag = r.remind === true;
  if (r.earlyReminderDays != null && (!p.auto || r.earlyReminderDays !== 3))
    throw Error("Only 3-day autopay checks are supported.");
  p.notes = r.notes == null ? "" : label(r.notes);
  p.method = r.method == null ? "" : label(r.method);
  const category = label(r.category ?? "Other").toLowerCase();
  p.category =
    category === "subscription"
      ? "Technology"
      : category === "transport"
        ? "Travel"
        : (categories.find((c) => c.toLowerCase() === category) ?? "");
  if (!p.category) throw Error("Unsupported category.");
  const last = isoDate(r.lastPaid),
    next = isoDate(r.nextDue);
  const raw = r.date == null ? "" : label(r.date).replace(/^from\s+/i, "");
  const ordinal = raw.match(/^(\d{1,2})(?:st|nd|rd|th)$/i);
  p.date = validDate(raw) ? raw : last || next;
  if (
    !p.date ||
    (raw &&
      !validDate(raw) &&
      !(rate === "Month-end" && /^last day of month$/i.test(raw)) &&
      !(
        rate === "Monthly" &&
        ordinal &&
        Number(ordinal[1]) === Number(p.date.slice(-2))
      ))
  )
    throw Error("Provide a start date or matching lastPaid / nextDue.");
  if (rate === "Month-end" && month(p.date, 0, true) !== p.date)
    throw Error("Use the last day of the month.");
  if (once && (next || !validDate(raw)))
    throw Error("One-time expenses need their own date and no nextDue.");
  if (last && last !== p.date)
    throw Error("Use the last paid cycle as the start date.");
  if (next) {
    const first = cycles([p], last ? day(last, 1) : p.date, day(next, 1))[0];
    if (first?.date !== next)
      throw Error("nextDue does not match the payment schedule.");
  }
  if (last && !once && !p.auto) p.paid = [last];
  validate({ items: [p], budget: 1 });
  return p;
}
export function jsonDrafts(text: string, remaining: number) {
  if (text.length > 32768)
    throw Error("Split JSON into smaller batches of up to 32,768 characters.");
  let data: unknown;
  try {
    data = JSON.parse(
      text.trim().replace(/^\x60{3}(?:json)?\s*([\s\S]*?)\s*\x60{3}$/i, "$1"),
    );
  } catch {
    throw Error(
      "Invalid JSON. Paste the complete array including both square brackets.",
    );
  }
  const rows = Array.isArray(data) ? data : [data];
  if (!rows.length || rows.length > remaining)
    throw Error("Enter between 1 and " + remaining + " payments.");
  return rows.map((row, i) => {
    try {
      return parseRecord(row);
    } catch (e) {
      throw Error("Payment " + (i + 1) + " — " + (e as Error).message);
    }
  });
}
