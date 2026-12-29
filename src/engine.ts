export const rates = [
  "One-time",
  "Daily",
  "Weekly",
  "Every 15 days",
  "Monthly",
  "Month-end",
  "Quarterly",
  "Yearly",
];
export const categories = [
  "Entertainment",
  "Technology",
  "Investment",
  "EMI",
  "Utilities",
  "Food",
  "Shopping",
  "Travel",
  "Health",
  "Personal",
  "Other",
];
export type Payment = {
  id: string;
  name: string;
  amount: number;
  currency: string;
  date: string;
  rate: string;
  category: string;
  auto: boolean;
  method: string;
  notes: string;
  flag: boolean;
  state: "Active" | "Paused" | "Cancelled";
  until?: string;
  pauses?: [string, string][];
  paused?: string;
  paid: string[];
  checked: string[];
  moves: Record<string, string>;
};
export type Book = { items: Payment[]; budget: number };
export type Cycle = {
  p: Payment;
  key: string;
  date: string;
  status: string;
  open: boolean;
};
export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const now = () => iso(new Date(Date.now() + 19800000));
export const stamp = (s: string) => Date.parse(s + "T00:00:00Z");
export const diff = (a: string, b: string) => (stamp(a) - stamp(b)) / 86400000;
export const day = (s: string, n: number) =>
  iso(new Date(stamp(s) + 86400000 * n));
export const first = (s: string) => s.slice(0, 7) + "-01";
export function month(s: string, n: number, end = false) {
  const d = new Date(stamp(first(s)));
  d.setUTCMonth(d.getUTCMonth() + n + 1);
  d.setUTCDate(0);
  if (!end) d.setUTCDate(Math.min(+s.slice(-2), d.getUTCDate()));
  return iso(d);
}
export const validDate = (s: string) =>
  /^20\d\d-\d\d-\d\d$/.test(s) && Number.isFinite(stamp(s)) && day(s, 0) === s;
export const once = (p: Payment) => p.rate === "One-time";
export function cycles(
  items: Payment[],
  start: string,
  stop: string,
  today = now(),
) {
  const out: Cycle[] = [];
  for (const p of items) {
    const add = (key: string, date: string) => {
      if (
        (p.paused && key >= p.paused) ||
        p.pauses?.some(([a, b]) => key >= a && key < b)
      )
        return;
      if (
        date < start ||
        date >= stop ||
        (p.until && key >= p.until) ||
        (p.state !== "Active" && date >= today)
      )
        return;
      const status = once(p)
        ? "One-time · Paid"
        : p.paid.includes(key)
          ? "Paid"
          : date < today
            ? p.auto
              ? "Auto-paid"
              : "Overdue"
            : date === today
              ? "Due today"
              : "Upcoming";
      out.push({
        p,
        key,
        date,
        status,
        open: status === "Upcoming" || status === "Due today",
      });
    };
    if (once(p)) {
      add(p.date, p.date);
      continue;
    }
    for (const [k, v] of Object.entries(p.moves)) add(k, v);
    const step = (
      { Daily: 1, Weekly: 7, "Every 15 days": 15 } as Record<string, number>
    )[p.rate];
    const stride = p.rate === "Yearly" ? 12 : p.rate === "Quarterly" ? 3 : 1;
    let i = step ? Math.max(0, Math.ceil(diff(start, p.date) / step)) : 0;
    for (; ; i++) {
      const k = step
        ? day(p.date, i * step)
        : month(p.date, i * stride, p.rate === "Month-end");
      if (k >= stop || (p.until && k >= p.until)) break;
      if (!p.moves[k]) add(k, k);
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}
export const reminders = (items: Payment[], today = now()) =>
  cycles(items, today, day(today, 4), today).filter(
    (c) => c.open && c.p.auto && !c.p.checked.includes(c.key),
  );
export const duplicate = (a: Payment, b: Payment) =>
  a.id !== b.id &&
  a.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
  a.amount === b.amount &&
  a.currency === b.currency &&
  a.rate === b.rate &&
  (!once(a) || a.date === b.date) &&
  b.state === "Active";
export function blank(date = now()): Payment {
  return {
    id: crypto.randomUUID(),
    name: "",
    amount: 0,
    currency: "INR",
    date,
    rate: "One-time",
    category: "Other",
    auto: false,
    method: "",
    notes: "",
    flag: false,
    state: "Active",
    paid: [],
    checked: [],
    moves: {},
  };
}
export function validate(book: Book) {
  if (
    !Number.isSafeInteger(book.budget) ||
    book.budget <= 0 ||
    !Array.isArray(book.items) ||
    new Set(book.items.map((p) => p.id)).size !== book.items.length
  )
    throw Error("Invalid budget or records");
  for (const p of book.items) {
    if (
      !/^[a-f0-9-]{36}$/.test(p.id) ||
      !Number.isSafeInteger(p.amount) ||
      p.amount <= 0 ||
      p.amount > 1e12 ||
      !["INR", "USD", "EUR", "GBP"].includes(p.currency) ||
      !validDate(p.date) ||
      !rates.includes(p.rate) ||
      !categories.includes(p.category) ||
      !p.name.trim() ||
      !["Active", "Paused", "Cancelled"].includes(p.state) ||
      typeof p.auto !== "boolean" ||
      typeof p.flag !== "boolean" ||
      (once(p) && p.auto) ||
      (p.until && !validDate(p.until)) ||
      ![
        ...p.checked,
        ...p.paid,
        ...Object.keys(p.moves),
        ...Object.values(p.moves),
      ].every(validDate)
    )
      throw Error("Check name, amount, date and recurrence");
    for (const s of [p.name, p.notes, p.method])
      if (
        typeof s !== "string" ||
        s.length > 200 ||
        /(?:\d[ -]?){12}|\b(cvv|cvc|password|pin|otp|passcode)\b/i.test(s)
      )
        throw Error(
          "Use short labels only. Remove credentials and long numbers.",
        );
  }
}
