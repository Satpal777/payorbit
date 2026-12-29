import Papa from "papaparse";
import { blank, day, type Book, type Cycle } from "./engine";
export function readCSV(s: string) {
  const result = Papa.parse<Record<string, string>>(s, {
    header: true,
    skipEmptyLines: true,
  });
  if (result.errors.length) throw Error();
  return result.data.map((r) => ({
    ...blank(),
    name: r.name,
    amount: Math.round(+r.amount * 100),
    date: r.date,
    currency: r.currency || "INR",
    category: r.category || "Other",
    rate: r.rate || "One-time",
    method: r.method || "",
    auto: r.auto?.toLowerCase() === "true",
    notes: r.notes || "",
    flag: r.flag?.toLowerCase() === "true",
  }));
}
export function files(book: Book, list: Cycle[], ics: boolean) {
  const compact = (s: string) => s.replaceAll("-", "");
  const data = ics
    ? [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//PayOrbit//Calendar//EN",
        ...list.flatMap(({ p, key, date }) => [
          "BEGIN:VEVENT",
          "UID:" + p.id + key + "@payorbit",
          "DTSTAMP:" +
            new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) +
            "Z",
          "DTSTART;VALUE=DATE:" + compact(date),
          "DTEND;VALUE=DATE:" + compact(day(date, 1)),
          "SUMMARY:" +
            p.name.replace(/[\r\n]/g, " ").replace(/([,;\\])/g, "\\$1") +
            " " +
            p.currency +
            " " +
            p.amount / 100,
          "END:VEVENT",
        ]),
        "END:VCALENDAR",
        "",
      ].join("\r\n")
    : Papa.unparse(
        book.items.map(
          ({
            name,
            amount,
            currency,
            date,
            category,
            rate,
            method,
            auto,
            notes,
            flag,
            state,
          }) => ({
            name,
            amount: amount / 100,
            currency,
            date,
            category,
            rate,
            method,
            auto,
            notes,
            flag,
            state,
          }),
        ),
        { escapeFormulae: true },
      );
  const a = document.createElement("a");
  a.download = "PayOrbit." + (ics ? "ics" : "csv");
  a.href = URL.createObjectURL(
    new Blob([data], { type: ics ? "text/calendar" : "text/csv" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
