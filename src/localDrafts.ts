import {
  blank,
  now,
  day,
  validate,
  validDate,
  month,
  rates,
} from "./engine.ts";
import { checkDescription } from "./ai.ts";
import { parseLine } from "./entry.ts";

// Only recognize complete lines. Never drop a line or infer a missing recurrence date.
export function localDrafts(input: string) {
  const lines = checkDescription(input)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (!lines.length || lines.length > 6) return null;
  const items = [];
  for (const line of lines) {
    const spent = line.match(
      /^spent\s+(?:₹|INR\s*)?(\d+(?:\.\d{1,2})?)\s+on\s+([^\d₹,;]+?)\s+(today|yesterday)\.?$/i,
    );
    const named = line.match(
      /^([^₹,;]+?)\s+(?:₹|INR\s+)(\d+(?:\.\d{1,2})?)\s+(?:(daily|weekly|monthly|every 15 days|quarterly|yearly|month-end)\s+(autopay|manual)\s+(?:from\s+|starting\s+)?)?(today|yesterday|20\d\d-\d\d-\d\d)\.?$/i,
    );
    if (!spent && !named) return null;
    const [, name, amount, rate, mode, when] = spent
      ? ["", spent[2], spent[1], "", "", spent[3]]
      : named!;
    if (
      !name.trim() ||
      name.length > 80 ||
      /\b(?:and|plus|autopay|monthly|weekly|yearly|daily)\b/i.test(name)
    )
      return null;
    const date =
      when.toLowerCase() === "today"
        ? now()
        : when.toLowerCase() === "yesterday"
          ? day(now(), -1)
          : when;
    if (!validDate(date)) return null;
    const p = blank(date);
    p.name = name.trim();
    p.amount = Math.round(Number(amount) * 100);
    p.category = parseLine(p.name.replace(/\d/g, "") + " ₹1").category;
    if (rate) {
      p.rate = rates.find((r) => r.toLowerCase() === rate.toLowerCase())!;
      p.auto = mode.toLowerCase() === "autopay";
      if (p.rate === "Month-end") p.date = month(date, 0, true);
    }
    items.push(p);
  }
  validate({ items, budget: 1 });
  return items;
}
