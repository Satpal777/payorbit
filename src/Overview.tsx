import { Wallet, Clock3, RefreshCw, Target } from "lucide-react";
import { day, once, type Cycle } from "./engine";
import { Logo } from "./logo";

type SummaryProps = {
  current: Cycle[];
  future: Cycle[];
  currentYear: Cycle[];
  currency: string;
  today: string;
  budget: number;
  hidden: boolean;
  money: (n: number) => string;
};

function Orbits() {
  return (
    <svg className="orbits" viewBox="0 0 160 140" fill="none" aria-hidden>
      <g transform="rotate(-38 115 72)" stroke="currentColor" strokeWidth="1">
        {[29, 44, 59, 74].map((r, i) => (
          <ellipse
            key={r}
            cx="115"
            cy="72"
            rx={r * 1.64}
            ry={r}
            opacity={0.48 - i * 0.075}
          />
        ))}
        <circle cx="115" cy="28" r="5" fill="#87f5c8" stroke="none" />
        <circle cx="18" cy="72" r="4" fill="white" stroke="none" />
        <circle cx="115" cy="101" r="3" fill="#ccc4ff" stroke="none" />
      </g>
    </svg>
  );
}

export function Overview({
  current,
  future,
  currentYear,
  currency,
  today,
  budget,
  hidden,
  money,
}: SummaryProps) {
  const matches = (c: Cycle) => c.p.currency === currency;
  const sum = (rows: Cycle[]) => rows.reduce((s, c) => s + c.p.amount, 0);
  const cycles = current.filter(matches);
  const spend = sum(cycles);
  const auto = cycles.filter((c) => c.p.auto);
  const upcoming = future.filter((c) => matches(c) && c.date < day(today, 7));
  const amounts = Array.from({ length: 7 }, (_, i) =>
    sum(upcoming.filter((c) => c.date === day(today, i))),
  );
  const percent = Math.round((100 * spend) / budget);
  const count = (n: number) => n + (n === 1 ? " payment" : " payments");
  const annual = sum(currentYear.filter((c) => matches(c) && !once(c.p)));
  return (
    <div className="cards" aria-label="Payment summary">
      <article className="total">
        <Orbits />
        <div>
          <Wallet />
          Monthly total
        </div>
        <strong>{money(spend)}</strong>
        <small>{count(cycles.length)}</small>
      </article>
      <article className="next" data-long={money(sum(upcoming)).length > 8}>
        <div>
          <Clock3 />
          <span className="nextName">Upcoming</span>
          <span className="shortName">Next 7 days</span>
        </div>
        <strong>{money(sum(upcoming))}</strong>
        <small>{count(upcoming.length)} · Next 7 days</small>
        {!hidden && upcoming.length > 0 && (
          <div
            className="spark"
            aria-label="Daily totals for the next seven days"
          >
            {amounts.map((value, i) => (
              <span
                key={i}
                title={day(today, i) + " · " + money(value)}
                style={{
                  height:
                    Math.max(10, (value * 100) / Math.max(...amounts)) + "%",
                }}
                data-empty={!value}
              />
            ))}
          </div>
        )}
      </article>
      <article className="autoTotal" data-long={money(sum(auto)).length > 8}>
        <div>
          <RefreshCw />
          Autopay
        </div>
        <strong>{money(sum(auto))}</strong>
        <small>{count(auto.length)} scheduled</small>
        <div className="stack" aria-hidden>
          {auto.slice(0, 3).map((c) => (
            <Logo key={c.key + c.p.id} {...c.p} />
          ))}
        </div>
      </article>
      <article
        className="budget"
        data-long={String(percent).length > 4 || money(budget).length > 12}
        data-over={!hidden && spend > budget}
      >
        <div>
          <Target />
          {currency === "INR" ? "Monthly budget" : "Annual recurring"}
        </div>
        {currency === "INR" ? (
          <>
            <strong>{hidden ? "••••" : percent + "%"}</strong>
            <small>
              {!hidden && spend > budget
                ? money(spend - budget) + " over"
                : "of " + money(budget)}
            </small>
            {!hidden && (
              <svg className="ring" viewBox="0 0 60 60" aria-hidden>
                <circle cx="30" cy="30" r="25" />
                <circle
                  cx="30"
                  cy="30"
                  r="25"
                  pathLength="100"
                  strokeDasharray={Math.min(percent, 100) + " 100"}
                  transform="rotate(-90 30 30)"
                />
              </svg>
            )}
          </>
        ) : (
          <>
            <strong>{money(annual)}</strong>
            <small>Yearly forecast · {currency}</small>
          </>
        )}
      </article>
    </div>
  );
}
