import { useState as state, useEffect, useRef, type ReactNode } from "react";
import {
  CalendarDays,
  ChartColumn,
  WalletCards,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Plus,
  Search,
  Eye,
  EyeOff,
  SlidersHorizontal,
  X,
  Wallet,
  Sparkles,
  ArrowUpRight,
  BellRing,
  Check,
  ArrowRight,
  Flag,
  Download,
  Upload,
  CalendarClock,
} from "lucide-react";
import {
  cycles,
  month,
  day,
  now,
  first,
  stamp,
  diff,
  blank,
  once,
  rates,
  categories,
  reminders,
  duplicate,
  validate,
  type Book,
  type Cycle,
  type Payment,
} from "./engine";
import { Overview } from "./Overview";
import { Logo } from "./logo";
import { QuickEntry } from "./QuickEntry";
import { files, readCSV } from "./files";
const fmt = (
  d: string,
  options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" },
) =>
  new Date(stamp(d)).toLocaleDateString("en-GB", {
    timeZone: "UTC",
    ...options,
  });
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const views = ["Month", "Week", "Year", "Agenda"];
const tabs = ["Calendar", "Payments", "Insights", "Settings"];
const navIcons = [CalendarDays, WalletCards, ChartColumn, Settings2];
export default function App({
  initial,
  api,
  account,
  revision = 0,
}: {
  initial: Book;
  api?: (s: string, b?: unknown) => Promise<any>;
  account?: ReactNode;
  revision?: number;
}) {
  const [book, setBook] = state(initial),
    rev = useRef(revision),
    [busy, wait] = state(false),
    lock = useRef(false);
  const [today, tick] = state(now),
    [date, go] = state(today),
    [tab, show] = state(0),
    [view, mode] = state("Month"),
    [modal, pop] = state(""),
    [hidden, hide] = state(false),
    [query, q] = state(""),
    [cat, filter] = state(""),
    [kind, how] = state(""),
    [status, which] = state(""),
    [currency, unit] = state("INR"),
    [filters, toggle] = state(false);
  const [draft, edit] = state(blank()),
    [selected, pick] = state<Cycle>(),
    [batch, stage] = state<Payment[]>([]),
    [move, to] = state(""),
    [undo, restore] = state<Cycle>(),
    [error, warn] = state(""),
    [notice, say] = state("");
  const session = useRef(0);
  useEffect(() => {
    if (modal !== "quick") session.current++;
    if (!modal) stage([]);
  }, [modal]);
  const requestId = session.current;
  const repeated = (p: Payment) =>
    [...items, ...batch].some((other) => duplicate(p, other));
  useEffect(() => {
    const id = setInterval(() => tick(now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape")
        pop((current) => (current === "adjust" ? "review" : ""));
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, []);
  useEffect(() => {
    const id = setTimeout(() => say(""), 3800);
    return () => clearTimeout(id);
  }, [notice]);
  const money = (n: number, u = currency) =>
    hidden
      ? "••••"
      : new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: u,
          minimumFractionDigits: n % 100 ? 2 : 0,
        }).format(n / 100);
  const total = (list: Cycle[]) =>
    list.reduce((a, c) => a + (c.p.currency === currency ? c.p.amount : 0), 0);
  const { items, budget } = book;
  const start = first(date),
    end = month(start, 1),
    year = date.slice(0, 4) + "-01-01";
  const week = day(date, -((new Date(stamp(date)).getUTCDay() + 6) % 7));
  const grid = day(start, -((new Date(stamp(start)).getUTCDay() + 6) % 7));
  const [compact, setCompact] = state(
    () => window.matchMedia("(max-width:590px)").matches,
  );
  useEffect(() => {
    const media = window.matchMedia("(max-width:590px)");
    const sync = () => setCompact(media.matches);
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);
  const weekView = view === "Week",
    perDay = weekView ? 20 : compact ? 1 : 2,
    base = weekView ? week : grid,
    count = weekView ? 7 : Math.ceil(diff(end, grid) / 7) * 7;
  const match = (p: Payment) =>
    (p.name + " " + p.method).toLowerCase().includes(query.toLowerCase()) &&
    (!cat || p.category === cat) &&
    (!kind ||
      (kind === "Autopay"
        ? p.auto
        : kind === "Manual"
          ? !p.auto && !once(p)
          : once(p)));
  const list = items.filter(match);
  const visible = (a: string, b: string) =>
    cycles(list, a, b, today).filter((c) => !status || status === c.status);
  const cells = visible(base, day(base, count)),
    current = visible(start, end);
  const future = cycles(items, today, day(today, 367), today).filter(
    (c) => c.open,
  );
  const alerts = reminders(items, today);
  const spend = total(current);
  const existing = items.some((p) => p.id === draft.id);
  function open(p: Payment, c?: Cycle) {
    if (hidden) {
      say("Turn off privacy mode to edit");
      return;
    }
    edit({ ...p });
    pick(c);
    warn("");
    pop("edit");
  }
  function add(d = today) {
    open({ ...blank(d), currency });
  }
  function details(c: Cycle) {
    open(c.p, c);
  }
  function change(p: Partial<Payment>) {
    edit({ ...draft, ...p });
  }
  async function save(b: Book, msg = "Saved") {
    if (lock.current) return false;
    lock.current = true;
    wait(true);
    try {
      validate(b);
      if (api)
        rev.current = (await api("book", { book: b, rev: rev.current })).rev;
      setBook(b);
      pop("");
      warn("");
      say(msg);
      return true;
    } catch (e) {
      warn((e as Error).message);
      return false;
    } finally {
      lock.current = false;
      wait(false);
    }
  }
  function upsert(p: Payment, check = false) {
    if (p.rate === "Month-end") p = { ...p, date: month(p.date, 0, true) };
    if (once(p)) p = { ...p, auto: false, paid: [], checked: [], moves: {} };
    if (
      check &&
      items.some((b) => duplicate(p, b)) &&
      !confirm("Possible duplicate. Save another payment?")
    )
      return;
    return save({ ...book, items: [...items.filter((i) => i.id !== p.id), p] });
  }
  async function check(c: Cycle, revert = false) {
    const p = items.find((i) => i.id === c.p.id)!;
    if (
      await upsert({
        ...p,
        checked: revert
          ? p.checked.filter((k) => k !== c.key)
          : [...p.checked, c.key],
      })
    )
      restore(revert ? undefined : c);
  }
  function reschedule(c: Cycle, d: string) {
    if (once(c.p)) {
      upsert({ ...c.p, date: d });
      return;
    }
    pick(c);
    to(d);
    pop("move");
  }
  function step(n: number) {
    go(
      weekView && tab === 0
        ? day(date, 7 * n)
        : month(date, view === "Year" && tab === 0 ? n * 12 : n),
    );
  }
  const flagged = items.filter((p) => p.flag && p.state === "Active");
  const upcoming =
    query || cat || kind || status
      ? visible(today, day(today, 367)).filter((c) => c.open)
      : future;
  const activeFilters = [query, kind, cat, status, currency !== "INR"].filter(
    Boolean,
  ).length;
  const searchBox = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (dialog.current) dialog.current.scrollTop = 0;
  }, [modal]);
  const inDialog = !!modal;
  useEffect(() => {
    if (!inDialog) return;
    const prior = document.activeElement;
    const el = dialog.current;
    if (el && !el.contains(prior)) el.focus();
    const original = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = original;
      if (prior instanceof HTMLElement) prior.focus({ preventScroll: true });
    };
  }, [inDialog]);
  function openFilters() {
    toggle(true);
    requestAnimationFrame(() => searchBox.current?.focus());
  }
  function reset() {
    q("");
    how("");
    filter("");
    which("");
    unit("INR");
  }
  const monthControls = (
    <div className="monthControls">
      <h1 aria-live="polite">
        {!tab && view === "Year" ? (
          date.slice(0, 4)
        ) : (
          <>
            {fmt(date, { month: "long" })} <span>{date.slice(0, 4)}</span>
          </>
        )}
      </h1>
      <div className="arrows">
        <button aria-label="Previous" onClick={() => step(-1)}>
          <ChevronLeft />
        </button>
        <button aria-label="Next" onClick={() => step(1)}>
          <ChevronRight />
        </button>
      </div>
      <button
        className={"outline today " + (date !== today ? "away" : "")}
        onClick={() => {
          go(today);
          if (!tab && view === "Year") mode("Month");
        }}
      >
        Today
      </button>
    </div>
  );
  function row(c: Cycle, up = false) {
    const left = diff(c.date, today);
    return (
      <button className="row" key={c.p.id + c.key} onClick={() => details(c)}>
        <Logo {...c.p} />
        <span>
          <b>{c.p.name}</b>
          <small>
            {fmt(c.date)} ·{" "}
            {once(c.p) ? c.status : c.p.auto ? "Autopay" : "Manual"}
          </small>
        </span>
        <span>
          <b>{money(c.p.amount, c.p.currency)}</b>
          <small
            className={
              up
                ? "due " + (left < 2 ? "soon" : "")
                : c.status === "Overdue"
                  ? "red"
                  : c.status === "Paid" || c.status === "Auto-paid"
                    ? "paid"
                    : ""
            }
          >
            {up
              ? left === 0
                ? "Today"
                : left === 1
                  ? "Tomorrow"
                  : "In " + left + " days"
              : once(c.p)
                ? c.p.category
                : c.status}
          </small>
        </span>
      </button>
    );
  }
  const empty = <p className="muted">No matching payments</p>;
  const currentYear = visible(year, month(year, 12));
  const recurringByMonth = Array<number>(12).fill(0);
  for (const { date: due, p } of currentYear) {
    if (!once(p) && p.currency === currency)
      recurringByMonth[Number(due.slice(5, 7)) - 1] += p.amount;
  }
  const prev = total(visible(month(start, -1), start));
  function bars(key: "category" | "method") {
    const groups = new Map<string, number>();
    for (const { p } of current)
      if (p.currency === currency)
        groups.set(
          p[key] || "Unspecified",
          (groups.get(p[key] || "Unspecified") || 0) + p.amount,
        );
    return Array.from(groups)
      .sort((a, b) => b[1] - a[1])
      .map(([k, n]) => (
        <div key={k} className="bar">
          <b>{k}</b>
          <span>{money(n)}</span>
          {!hidden && <progress aria-label={k} max={spend || 1} value={n} />}
        </div>
      ));
  }
  const nav = tabs.map((name, i) => {
    const Icon = navIcons[i];
    return (
      <button
        key={name}
        className={tab === i ? "active" : ""}
        aria-current={tab === i ? "page" : undefined}
        onClick={() => {
          show(i);
          window.scrollTo(0, 0);
        }}
      >
        <Icon />
        {name}
      </button>
    );
  });
  return (
    <>
      <header inert={!!modal}>
        <div className="wrap head">
          <strong>
            <img alt="" src="/192.png" />
            PayOrbit
          </strong>
          <nav aria-label="Main">
            {nav.slice(0, 2)}
            <button
              className="mobile primary"
              aria-label="Add"
              disabled={hidden}
              onClick={() => add()}
            >
              <Plus />
            </button>
            {nav.slice(2)}
          </nav>
          <div className="flex">
            {!api && (
              <small className="badge" title="Sample data resets on reload">
                Demo
              </small>
            )}
            <button
              title="Privacy mode"
              aria-pressed={hidden}
              onClick={() => hide(!hidden)}
            >
              {hidden ? <EyeOff /> : <Eye />}
            </button>
            <button
              title="Reminders"
              onClick={() => pop("reminders")}
              className={alerts.length ? "dot" : ""}
            >
              <BellRing />
            </button>
            {account}
          </div>
        </div>
      </header>
      <main className="wrap" inert={!!modal}>
        <div className="heading">
          {tab ? <h1>{tabs[tab]}</h1> : monthControls}
          <div className="flex">
            <button
              disabled={hidden}
              className="outline quickButton"
              aria-label="Quick entry"
              onClick={() => {
                warn("");
                pop("quick");
              }}
            >
              <Sparkles />
              <span>Quick entry</span>
            </button>
            <button
              disabled={hidden}
              className="primary desktop"
              onClick={() => add()}
            >
              <Plus /> Add payment
            </button>
          </div>
        </div>
        {!modal && error && (
          <p role="alert" className="red">
            {error}
          </p>
        )}
        {tab !== 3 && (
          <>
            {tab !== 0 && <div className="subMonth">{monthControls}</div>}
            <Overview
              current={current}
              future={upcoming}
              currentYear={currentYear}
              currency={currency}
              today={today}
              hidden={hidden}
              budget={budget}
              money={money}
            />
            {alerts.length > 0 && (
              <button className="phoneCheck" onClick={() => pop("reminders")}>
                <Wallet /> {alerts.length} balance{" "}
                {alerts.length === 1 ? "check" : "checks"} due <ChevronRight />
              </button>
            )}
            <div className="layout">
              <section className="panel cal">
                {items.length === 0 && (
                  <div className="welcome">
                    <CalendarDays />
                    <span>
                      <b>Start your calendar</b>
                      <small>Choose a date or add your first payment.</small>
                    </span>
                    <button className="primary" onClick={() => add()}>
                      <Plus />
                      Add
                    </button>
                  </div>
                )}
                <div className="tools">
                  {!tab ? (
                    <div
                      className="switcher"
                      role="group"
                      aria-label="Calendar view"
                    >
                      {views.map((v) => (
                        <button
                          key={v}
                          aria-pressed={view === v}
                          onClick={() => mode(v)}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <h2>
                      {tab === 1 ? "Your payments" : "Spending · " + currency}
                    </h2>
                  )}
                  <div className="flex">
                    <button
                      className="outline searchButton"
                      aria-label="Search payments"
                      title="Search payments"
                      onClick={openFilters}
                    >
                      <Search />
                    </button>
                    <button
                      className={
                        "outline filterButton " +
                        (filters || activeFilters ? "active" : "")
                      }
                      aria-expanded={filters}
                      aria-label="Search and filters"
                      title="Search and filters"
                      onClick={() => toggle(!filters)}
                    >
                      <SlidersHorizontal />
                      <span>Filters</span>
                      {activeFilters > 0 && <b>{activeFilters}</b>}
                    </button>
                  </div>
                </div>
                {filters && (
                  <div className="filters">
                    <input
                      ref={searchBox}
                      type="search"
                      aria-label="Find by name or payment method"
                      placeholder="Name or method"
                      value={query}
                      onChange={(e) => q(e.target.value)}
                    />
                    {[
                      ["Category", cat, filter, categories],
                      ["Type", kind, how, ["Autopay", "Manual", "One-time"]],
                      [
                        "Status",
                        status,
                        which,
                        [
                          "Overdue",
                          "Paid",
                          "Upcoming",
                          "Due today",
                          "Auto-paid",
                          "One-time · Paid",
                        ],
                      ],
                      [
                        "Currency",
                        currency,
                        unit,
                        ["INR", "USD", "GBP", "EUR"],
                      ],
                    ].map(([label, val, fn, opts]) => (
                      <select
                        aria-label={String(label)}
                        key={String(label)}
                        value={String(val)}
                        onChange={(e) => (fn as typeof filter)(e.target.value)}
                      >
                        {label !== "Currency" && (
                          <option value="">{String(label)}</option>
                        )}
                        {(opts as string[]).map((o) => (
                          <option key={o}>{o}</option>
                        ))}
                      </select>
                    ))}
                    <button onClick={reset}>Clear</button>
                  </div>
                )}
                {!tab && weekView && (
                  <h3 className="weekTitle">
                    {fmt(week)} – {fmt(day(week, 6))}
                  </h3>
                )}
                {tab === 2 ? (
                  <div className="pad insights">
                    <h2>{money(spend)}</h2>
                    <p>
                      {!hidden && spend > prev ? "+" : ""}
                      {money(spend - prev)} vs last month
                    </p>
                    <h3>Recurring payments · {year.slice(0, 4)}</h3>
                    <div className="trend">
                      {range(12).map((i) => {
                        const n = recurringByMonth[i];
                        return (
                          <button
                            key={i}
                            title={money(n)}
                            aria-pressed={month(year, i) === start}
                            aria-label={
                              fmt(month(year, i), { month: "long" }) +
                              " " +
                              money(n)
                            }
                            onClick={() => go(month(year, i))}
                          >
                            <i
                              style={{
                                height: hidden
                                  ? 5
                                  : Math.max(
                                      2,
                                      (130 * n) /
                                        Math.max(1, ...recurringByMonth),
                                    ),
                              }}
                            />
                            {fmt(month(year, i), { month: "short" })}
                          </button>
                        );
                      })}
                    </div>
                    <p>
                      Annual recurring forecast ·{" "}
                      {money(total(currentYear.filter((c) => !once(c.p))))}
                    </p>
                    <h3>Largest payment</h3>
                    {current
                      .filter((c) => c.p.currency === currency)
                      .sort((a, b) => b.p.amount - a.p.amount)
                      .slice(0, 1)
                      .map((c) => row(c))}
                    <h3>Categories</h3>
                    {bars("category")}
                    <h3>Payment methods</h3>
                    {bars("method")}
                    <h3>Daily spending</h3>
                    <div className="heat">
                      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(
                        (label) => (
                          <small key={label}>{label}</small>
                        ),
                      )}
                      {range(diff(start, grid)).map((i) => (
                        <span key={"blank" + i} />
                      ))}
                      {range(diff(end, start)).map((i) => {
                        const n = total(
                          current.filter((c) => c.date === day(start, i)),
                        );
                        return (
                          <button
                            key={i}
                            title={money(n)}
                            style={{
                              background:
                                "rgba(99,78,230," +
                                (hidden
                                  ? 0
                                  : Math.min(
                                      0.75,
                                      0.04 + (3 * n) / (spend || 1),
                                    )) +
                                ")",
                            }}
                            onClick={() => {
                              go(day(start, i));
                              pop("day");
                            }}
                          >
                            {i + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : tab === 1 || view === "Agenda" ? (
                  <div className="pad">
                    <h3>Scheduled and recorded · {current.length}</h3>
                    {current.length ? current.map((c) => row(c)) : empty}
                    {tab === 1 && (
                      <>
                        <h3>All recurring plans</h3>
                        {list
                          .filter((p) => !once(p))
                          .map((p) => (
                            <button
                              className="row"
                              key={p.id}
                              onClick={() => open(p)}
                            >
                              <Logo {...p} />
                              {p.name}
                              <small>
                                {p.rate} · {p.state}
                              </small>
                            </button>
                          ))}
                      </>
                    )}
                  </div>
                ) : view === "Year" ? (
                  <div className="months">
                    {range(12).map((i) => (
                      <button
                        key={i}
                        onClick={() => {
                          go(month(year, i));
                          mode("Month");
                        }}
                      >
                        {fmt(month(year, i), { month: "long" })}
                        <small>{money(recurringByMonth[i])} recurring</small>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="grid">
                    {"Mon Tue Wed Thu Fri Sat Sun".split(" ").map((d) => (
                      <small key={d}>{d}</small>
                    ))}
                    {range(count).map((i) => {
                      const d = day(base, i),
                        entries = cells.filter((c) => c.date === d);
                      return (
                        <div
                          key={d}
                          className={
                            "cell " +
                            (d === today
                              ? "current "
                              : !weekView && first(d) !== start
                                ? "outside "
                                : "") +
                            (weekView ? "week" : "")
                          }
                          role="button"
                          tabIndex={0}
                          aria-label={"Add on " + d}
                          onKeyDown={(e) => {
                            if (
                              e.target === e.currentTarget &&
                              (e.key === "Enter" || e.key === " ")
                            ) {
                              e.preventDefault();
                              add(d);
                            }
                          }}
                          onClick={() => add(d)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => {
                            const c = cells.find(
                              (c) =>
                                c.p.id + c.key ===
                                e.dataTransfer.getData("text/plain"),
                            );
                            if (c && !hidden) reschedule(c, d);
                          }}
                        >
                          <b aria-current={d === today ? "date" : undefined}>
                            {+d.slice(-2)}
                          </b>
                          {entries.slice(0, perDay).map((c) => (
                            <button
                              key={c.p.id + c.key}
                              className={
                                "chip " +
                                (c.status === "Overdue"
                                  ? "late"
                                  : c.p.auto
                                    ? "auto"
                                    : once(c.p)
                                      ? "once"
                                      : "manual")
                              }
                              aria-label={[
                                c.p.name,
                                fmt(c.date),
                                money(c.p.amount, c.p.currency),
                                c.status,
                              ].join(", ")}
                              title={[
                                c.p.name,
                                money(c.p.amount, c.p.currency),
                                c.status,
                              ].join(" · ")}
                              draggable={!hidden}
                              onDragStart={(e) =>
                                e.dataTransfer.setData(
                                  "text/plain",
                                  c.p.id + c.key,
                                )
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                details(c);
                              }}
                            >
                              <Logo {...c.p} />
                              <span>{money(c.p.amount, c.p.currency)}</span>
                            </button>
                          ))}
                          {entries.length > perDay && (
                            <button
                              className="more"
                              aria-label={"All payments on " + d}
                              onClick={(e) => {
                                e.stopPropagation();
                                go(d);
                                pop("day");
                              }}
                            >
                              +{entries.length - perDay}
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {!tab && (view === "Month" || weekView) && (
                  <footer>
                    <span>Autopay</span>
                    <span>Manual</span>
                    <span>One-time</span>
                    <span>Overdue</span>
                  </footer>
                )}
              </section>
              <aside>
                {(alerts.length > 0 || undo) && (
                  <section className="panel balance">
                    {alerts.length > 0 && (
                      <button
                        className="balanceLink"
                        onClick={() => pop("reminders")}
                      >
                        <i>
                          <Wallet />
                        </i>
                        <span>
                          <b>Balance check</b>
                          <small>
                            {alerts.length}{" "}
                            {alerts.length === 1 ? "autopay" : "autopays"} due
                            within 3 days
                          </small>
                        </span>
                        <ChevronRight />
                      </button>
                    )}
                    {undo && (
                      <button
                        className="undo"
                        onClick={() => check(undo, true)}
                      >
                        Undo check · {undo.p.name}
                      </button>
                    )}
                  </section>
                )}
                <section className="panel pad">
                  <h2>
                    Upcoming payments{" "}
                    <button
                      title="All upcoming"
                      onClick={() => pop("upcoming")}
                    >
                      View all <ArrowUpRight />
                    </button>
                  </h2>
                  {upcoming.length ? (
                    upcoming.slice(0, 6).map((c) => row(c, true))
                  ) : (
                    <p className="muted">
                      No upcoming payments
                      {activeFilters ? " match your filters" : ""}.
                    </p>
                  )}
                </section>
                <section className="panel pad">
                  <h2>
                    <span>
                      <Flag />
                      Needs Looking
                    </span>
                    <em>{flagged.length}</em>
                  </h2>
                  {flagged.map((p) => (
                    <button key={p.id} className="row" onClick={() => open(p)}>
                      <Logo {...p} />
                      {p.name}
                      <ChevronRight />
                    </button>
                  ))}
                  {!flagged.length && <small>No flagged payments</small>}
                </section>
              </aside>
            </div>
          </>
        )}
        {tab === 3 && (
          <section className="panel pad settings">
            <h2>
              <span>
                <Settings2 />
                Preferences
              </span>
            </h2>
            <p>
              {api
                ? "Private account"
                : "Demo · Use fictional data only. Changes reset on reload."}
            </p>
            {!hidden && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save({
                    ...book,
                    budget: Math.round(
                      Number(new FormData(e.currentTarget).get("budget")) * 100,
                    ),
                  });
                }}
              >
                <label htmlFor="budget">Monthly budget (INR)</label>
                <input
                  id="budget"
                  name="budget"
                  type="number"
                  required
                  min="1"
                  defaultValue={budget / 100}
                />
                <button className="primary">Update</button>
              </form>
            )}
            <button
              className="outline"
              disabled={!api}
              onClick={async () => {
                try {
                  if (!api || !("PushManager" in window)) throw Error();
                  const r = await navigator.serviceWorker.ready;
                  const sub = await r.pushManager.subscribe({
                    applicationServerKey: import.meta.env.VITE_VAPID_PUBLIC_KEY,
                    userVisibleOnly: true,
                  });
                  await api("push", sub.toJSON());
                  say("Reminders enabled on this device");
                } catch {
                  warn(
                    "Check installation, notification permission and push configuration.",
                  );
                }
              }}
            >
              <BellRing />
              Enable 9 AM IST reminders
            </button>
            <small>
              One device at a time. Notifications include amounts and names.
              Auto-paid assumes the scheduled debit went through.
            </small>
            <h3>Data tools</h3>
            <small>
              Exports include unmasked details. CSV contains payment
              definitions. ICS covers the displayed month.
            </small>
            <div className="flex">
              <button
                disabled={hidden}
                className="outline"
                onClick={() => files(book, current, false)}
              >
                <Download /> Export CSV
              </button>
              <button
                disabled={hidden}
                className="outline"
                onClick={() => files(book, current, true)}
              >
                <CalendarClock /> Export ICS
              </button>
            </div>
            <label>
              <Upload /> Import CSV{" "}
              <input
                type="file"
                accept=".csv"
                onChange={async (e) => {
                  try {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const rows = readCSV(await f.text());
                    const clean = rows.filter(
                      (p, i) =>
                        ![...items, ...rows.slice(0, i)].some((b) =>
                          duplicate(p, b),
                        ),
                    );
                    if (
                      confirm(
                        "Add " +
                          clean.length +
                          " records? Skipping " +
                          (rows.length - clean.length) +
                          " possible duplicates.",
                      )
                    )
                      save({ ...book, items: items.concat(clean) });
                  } catch {
                    warn("Check CSV format against an exported example.");
                  }
                }}
              />
            </label>
          </section>
        )}
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget)
              pop(modal === "adjust" ? "review" : "");
          }}
        >
          <div
            role="dialog"
            aria-modal
            aria-labelledby="dialogTitle"
            tabIndex={-1}
            ref={dialog}
            className={"dialog " + modal}
          >
            <h2 id="dialogTitle">
              {modal === "review"
                ? "Review drafts"
                : modal === "adjust"
                  ? "Edit draft"
                  : modal === "edit"
                    ? existing
                      ? "Edit payment"
                      : "Add payment"
                    : modal === "day"
                      ? fmt(date)
                      : modal === "quick"
                        ? "Quick entry"
                        : modal === "move"
                          ? "Reschedule to " + fmt(move)
                          : modal === "upcoming"
                            ? "Upcoming · next 12 months"
                            : "Balance checks"}
              <button
                title="Close"
                onClick={() => pop(modal === "adjust" ? "review" : "")}
              >
                <X />
              </button>
            </h2>
            {modal === "quick" && (
              <QuickEntry
                api={api}
                open={open}
                review={(rows) => {
                  if (session.current !== requestId) return;
                  stage(rows);
                  pop("review");
                }}
              />
            )}
            {modal === "review" && (
              <>
                <small>
                  Check each amount and date. Tap a payment to edit it. Nothing
                  has been saved yet.
                </small>
                {batch.map((p) => (
                  <div key={p.id} className="draftRow">
                    <button
                      disabled={busy}
                      className="row"
                      onClick={() => {
                        edit(p);
                        pick(undefined);
                        warn("");
                        pop("adjust");
                      }}
                    >
                      <Logo {...p} />
                      <span>
                        <b>{p.name}</b>
                        <small>
                          {p.date} ·{" "}
                          {once(p)
                            ? "One-time · Paid"
                            : p.rate + (p.auto ? " · Autopay" : " · Manual")}
                        </small>
                        <small>
                          {[p.category, p.method].filter(Boolean).join(" · ")}
                        </small>
                        {repeated(p) && (
                          <small className="red">Possible duplicate</small>
                        )}
                      </span>
                      <b>{money(p.amount, p.currency)}</b>
                    </button>
                    <button
                      disabled={busy}
                      title={"Remove " + p.name}
                      onClick={() => {
                        stage(batch.filter((b) => b !== p));
                        if (batch.length === 1) pop("quick");
                      }}
                    >
                      <X />
                    </button>
                  </div>
                ))}
                <button
                  className="primary wide"
                  disabled={busy}
                  onClick={() => {
                    if (
                      batch.some(repeated) &&
                      !confirm("Possible duplicates. Save all drafts anyway?")
                    )
                      return;
                    save({ ...book, items: [...items, ...batch] });
                  }}
                >
                  Save {batch.length}{" "}
                  {batch.length === 1 ? "payment" : "payments"}
                </button>
                <button
                  className="wide"
                  disabled={busy}
                  onClick={() => {
                    stage([]);
                    warn("");
                    pop("quick");
                  }}
                >
                  Discard drafts
                </button>
              </>
            )}
            {modal === "upcoming" &&
              (upcoming.length ? upcoming.map((c) => row(c, true)) : empty)}
            {modal === "reminders" && (
              <>
                {alerts.map((c) => (
                  <div key={c.key + c.p.id}>
                    {row(c, true)}
                    <button
                      className="primary wide"
                      disabled={busy}
                      onClick={() => check(c)}
                    >
                      {" "}
                      <Check />
                      Checked — balance is ready
                    </button>
                  </div>
                ))}
                {!alerts.length && <p>All clear for the next three days.</p>}
                {future
                  .filter((c) => c.p.checked.includes(c.key))
                  .map((c) => (
                    <button key={c.p.id + c.key} onClick={() => check(c, true)}>
                      Undo check · {c.p.name} · {fmt(c.date)}
                    </button>
                  ))}
              </>
            )}
            {modal === "day" && (
              <>
                {visible(date, day(date, 1)).map((c) => row(c))}
                <button onClick={() => add(date)}>+ Add payment</button>
              </>
            )}
            {modal === "move" && selected && (
              <>
                <button
                  onClick={() =>
                    upsert({
                      ...selected.p,
                      moves: { ...selected.p.moves, [selected.key]: move },
                    })
                  }
                >
                  This occurrence only
                </button>
                <button
                  disabled={move < selected.key && move < today}
                  onClick={() =>
                    save({
                      ...book,
                      items: [
                        ...items.filter((p) => p.id !== selected.p.id),
                        { ...selected.p, until: selected.key },
                        {
                          ...selected.p,
                          id: crypto.randomUUID(),
                          date: move,
                          rate:
                            selected.p.rate === "Month-end"
                              ? "Monthly"
                              : selected.p.rate,
                          checked: [],
                          paid: [],
                          moves: {},
                        },
                      ],
                    })
                  }
                >
                  This and future occurrences{" "}
                  {selected.p.rate === "Month-end" ? "(switch to monthly)" : ""}
                </button>
              </>
            )}
            {(modal === "edit" || modal === "adjust") && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (modal === "adjust") {
                    const p = {
                      ...draft,
                      auto: !once(draft) && draft.auto,
                      date:
                        draft.rate === "Month-end"
                          ? month(draft.date, 0, true)
                          : draft.date,
                    };
                    try {
                      validate({ items: [p], budget });
                    } catch (e) {
                      warn((e as Error).message);
                      return;
                    }
                    stage(batch.map((b) => (b.id === p.id ? p : b)));
                    warn("");
                    pop("review");
                    return;
                  }
                  upsert(draft, true);
                }}
              >
                <div className="preview row">
                  <Logo {...draft} />
                  <span>
                    <b>{draft.name || "Payment preview"}</b>
                    <small>
                      {selected?.status ||
                        (once(draft) ? "One-time · Paid" : draft.rate)}
                    </small>
                  </span>
                  {money(draft.amount, draft.currency)}
                </div>
                {selected && (
                  <div className="flex">
                    <small>{fmt(selected.date)}</small>
                    {!selected.p.auto &&
                      !once(selected.p) &&
                      selected.status !== "Paid" && (
                        <button
                          type="button"
                          className="active"
                          onClick={() =>
                            upsert({
                              ...selected.p,
                              paid: selected.p.paid.concat(selected.key),
                            })
                          }
                        >
                          Mark paid
                        </button>
                      )}
                    <button
                      type="button"
                      onClick={() => {
                        const s = prompt("Move to YYYY-MM-DD", selected.date);
                        if (s) reschedule(selected, s);
                      }}
                    >
                      Move
                    </button>
                  </div>
                )}
                <label>
                  Name
                  <input
                    required
                    maxLength={80}
                    value={draft.name}
                    placeholder="e.g. Apple Music"
                    onChange={(e) => change({ name: e.target.value })}
                  />
                </label>
                <div className="pair">
                  <label>
                    Amount
                    <input
                      required
                      type="number"
                      min=".01"
                      step=".01"
                      defaultValue={draft.amount / 100 || ""}
                      onChange={(e) =>
                        change({ amount: Math.round(+e.target.value * 100) })
                      }
                    />
                  </label>
                  <label>
                    Currency
                    <select
                      value={draft.currency}
                      onChange={(e) => change({ currency: e.target.value })}
                    >
                      {["INR", "USD", "GBP", "EUR"].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {once(draft) ? "Date" : "First payment"}
                    <input
                      required
                      type="date"
                      value={draft.date}
                      onChange={(e) => change({ date: e.target.value })}
                    />
                  </label>
                  <label>
                    Repeat
                    <select
                      value={draft.rate}
                      onChange={(e) => change({ rate: e.target.value })}
                    >
                      {rates.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Category
                    <select
                      value={draft.category}
                      onChange={(e) => change({ category: e.target.value })}
                    >
                      {categories.map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Payment method
                    <input
                      placeholder="Label only"
                      value={draft.method}
                      onChange={(e) => change({ method: e.target.value })}
                    />
                  </label>
                </div>
                <label>
                  Notes
                  <input
                    value={draft.notes}
                    onChange={(e) => change({ notes: e.target.value })}
                    placeholder="Leave out card details and PINs"
                  />
                </label>
                {!once(draft) && (
                  <label>
                    <input
                      type="checkbox"
                      checked={draft.auto}
                      onChange={(e) => change({ auto: e.target.checked })}
                    />{" "}
                    Autopay
                  </label>
                )}
                <label>
                  <input
                    type="checkbox"
                    checked={draft.flag}
                    onChange={(e) => change({ flag: e.target.checked })}
                  />{" "}
                  Remind me — needs looking
                </label>
                <button className="primary wide" disabled={busy}>
                  {modal === "adjust"
                    ? "Update draft"
                    : existing && !once(draft)
                      ? "Save entire series"
                      : "Save payment"}
                </button>
                {existing && (
                  <div className="flex">
                    <button
                      type="button"
                      onClick={() =>
                        open({
                          ...draft,
                          id: crypto.randomUUID(),
                          state: "Active",
                          checked: [],
                          paid: [],
                          moves: {},
                          until: undefined,
                        })
                      }
                    >
                      Duplicate
                    </button>
                    {!once(draft) && draft.state !== "Cancelled" && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            upsert({
                              ...draft,
                              ...(draft.state === "Active"
                                ? { state: "Paused", paused: today }
                                : {
                                    state: "Active",
                                    paused: undefined,
                                    pauses: [
                                      ...(draft.pauses || []),
                                      [draft.paused || today, today],
                                    ],
                                  }),
                            })
                          }
                        >
                          {draft.state === "Active" ? "Pause" : "Resume"}
                        </button>
                        <button
                          type="button"
                          className="red"
                          onClick={() => {
                            if (confirm("Stop future cycles?"))
                              upsert({
                                ...draft,
                                state: "Cancelled",
                                until: today,
                              });
                          }}
                        >
                          Cancel plan
                        </button>
                      </>
                    )}
                    {once(draft) && (
                      <button
                        type="button"
                        className="red"
                        onClick={() => {
                          if (confirm("Delete this expense?"))
                            save({
                              ...book,
                              items: items.filter((p) => p.id !== draft.id),
                            });
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                )}
              </form>
            )}
            {error && (
              <p role="alert" className="red">
                {error}
              </p>
            )}
          </div>
        </div>
      )}
      {notice && (
        <div role="status" className="toast">
          {notice}
        </div>
      )}
    </>
  );
}
