import { blank, rates, month, now, day } from "./engine.ts";
export function parseLine(input: string) {
  const p = blank(),
    s = input.trim(),
    date = s.match(/\b20\d\d-\d\d-\d\d\b/)?.[0];
  const amt = s
    .replace(date || "", "")
    .match(/(?:₹|rs\.?|inr|\$)?\s*(\d[\d,]*(?:\.\d{1,2})?)(?!\d|st|nd|th|rd)/i);
  if (!amt) throw Error("Include an amount after the name");
  p.amount = Math.round(Number(amt[1].replaceAll(",", "")) * 100);
  p.name = s
    .split(amt[0])[0]
    .replace(/^(add|spent|paid)\s+/i, "")
    .trim();
  if (amt[0].includes("$")) p.currency = "USD";
  p.method = s.match(/(?:using|via|through) (.+)$/i)?.[1] || "";
  p.rate = /month[ -]?end|last day/i.test(s)
    ? "Month-end"
    : rates.find((r) => s.toLowerCase().includes(r.toLowerCase())) ||
      "One-time";
  p.auto = p.rate !== "One-time" && /auto[ -]?pay/i.test(s);
  const d = s.match(/(?:on (?:the )?)(\d\d?)(?:th|st|nd|rd)?\b/i);
  if (date) p.date = date;
  else if (d) {
    p.date = now().slice(0, 8) + d[1].padStart(2, "0");
    if (p.date < now()) p.date = month(p.date, 1);
  } else if (/yesterday/i.test(s)) p.date = day(now(), -1);
  if (p.rate === "Month-end") p.date = month(p.date, 0, true);
  p.category =
    Object.entries({
      Entertainment: /netflix|spotify|youtube|prime|hotstar/i,
      Technology: /github|cloud|chatgpt|apple|claude/i,
      Travel: /petrol|fuel|cab|uber|metro|parking|toll/i,
      Food: /lunch|food|dinner|swiggy|zomato|grocer/i,
      Investment: /sip|fund|groww/i,
      EMI: /loan|emi/i,
      Utilities: /jio|electric|recharge|wifi|airtel/i,
      Health: /medicine|pharma/i,
    }).find(([, re]) => re.test(p.name))?.[0] || "Other";
  return p;
}
