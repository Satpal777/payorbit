import { parseLine } from "./entry";
import { now, day, first, month } from "./engine";
export function sample() {
  const t = now();
  const items = [
    "Netflix 649",
    "Spotify 119",
    "Petrol 1620",
    "Apple Music 99",
    "Home EMI 14500",
    "Swiggy 428",
    "Google One 130",
    "GitHub 340",
    "Uber 385",
    "Jio Fiber 999",
    "Groceries 1760",
    "YouTube 149",
    "Electricity 2130",
    "Zomato 564",
    "Figma 1200",
    "Amazon Prime 299",
    "Broadband 899",
    "SIP 5000",
    "Cloudflare 430",
    "Notion 820",
  ].map((line, i) => {
    const p = parseLine(line),
      delta = [
        1, 3, -12, -5, -21, -7, -8, 6, -16, -10, -1, -3, 4, -5, -14, -6, -19, 2,
        -23, 8,
      ][i];
    p.date = day(t, delta);
    if (![2, 5, 8, 10, 13].includes(i)) {
      p.rate = "Monthly";
      p.auto = ![12, 16].includes(i);
      p.method = p.auto ? "HDFC" : "UPI";
      if (delta > 0) p.date = month(p.date, -1);
      if (i === 16) p.paid = [p.date];
    }
    p.flag = i === 12;
    return p;
  });
  return { items, budget: 5000000 };
}
