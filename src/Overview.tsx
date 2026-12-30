import NumberFlow from "@number-flow/react";

import { Wallet, RefreshCw, Clock3, Target } from "lucide-react";
import { day, once, type Cycle } from "./engine";
import { Logo } from "./logo";

export function Overview({
  current,
  future,
  annual,
  spend,
  budget,
  currency,
  hidden,
  today,
  label,
  total,
}: {
  current: Cycle[];
  future: Cycle[];
  annual: Cycle[];
  spend: number;
  budget: number;
  currency: string;
  hidden: boolean;
  today: string;
  label: string;
  total: (rows: Cycle[]) => number;
}) {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const matches = (c: Cycle) => c.p.currency === currency;
  const payments = current.filter(matches),
    auto = payments.filter((c) => c.p.auto);
  const logos = [...new Map(auto.map((c) => [c.p.name, c.p])).values()].slice(
    0,
    3,
  );
  const next = future.filter((c) => matches(c) && c.date < day(today, 7));
  const days = Array.from({ length: 7 }, (_, i) =>
    total(next.filter((c) => c.date === day(today, i))),
  );
  const percent = Math.round((100 * spend) / budget);
  function amount(n: number) {
    return hidden ? (
      "••••"
    ) : (
      <NumberFlow
        value={n / 100}
        locales="en-IN"
        animated={!reduce}
        format={{
          style: "currency",
          currency,
          minimumFractionDigits: n % 100 ? 2 : 0,
          maximumFractionDigits: 2,
        }}
      />
    );
  }
  const count = (n: number) => n + (n === 1 ? " payment" : " payments");
  return (
    <div className="cards">
      <article className="totalCard">
        <div className="flex">
          <Wallet />
          Monthly total
        </div>
        <strong>{amount(spend)}</strong>
        <small>
          {count(payments.length)} in {label}
        </small>
        <svg className="orbits" viewBox="0 0 150 150" aria-hidden="true">
          <g
            transform="rotate(-42 90 90)"
            fill="none"
            stroke="#b8adff"
            strokeWidth="1.2"
          >
            {[24, 34, 44, 54, 64, 74, 84].map((r, i) => (
              <ellipse
                key={r}
                cx="88"
                cy="93"
                rx={r * 1.28}
                ry={r * 0.62}
                opacity={0.84 - i * 0.08}
              />
            ))}
            <circle cx="31.7" cy="93" r="5" fill="#d6fa8c" stroke="none" />
            <circle cx="88" cy="53.3" r="3" fill="white" stroke="none" />
          </g>
        </svg>
      </article>
      <article>
        <div className="flex">
          <Clock3 />
          Upcoming
        </div>
        <strong>{amount(total(next))}</strong>
        <small>{count(next.length)} · Next 7 days</small>
        {!hidden && (
          <div className="weekBars" aria-hidden="true">
            {days.map((n, i) => (
              <i
                key={i}
                style={{
                  height: 4 + (29 * n) / Math.max(1, ...days),
                  opacity: n ? 1 : 0.25,
                }}
              />
            ))}
          </div>
        )}
      </article>
      <article>
        <div className="flex">
          <RefreshCw />
          Autopay
        </div>
        <strong>{amount(total(auto))}</strong>
        <small>
          {auto.length} scheduled {auto.length === 1 ? "cycle" : "cycles"}
        </small>
        <div className="logoPile">
          {logos.map((p) => (
            <Logo key={p.id} {...p} />
          ))}
        </div>
      </article>
      <article>
        <div className="flex">
          <Target />
          {currency === "INR" ? "Monthly budget" : "Annual recurring"}
        </div>
        {currency === "INR" ? (
          <>
            <strong>{hidden ? "••••" : percent + "%"}</strong>
            <small>
              {hidden ? "Budget hidden" : <>of {amount(budget)} used</>}
            </small>
            {!hidden && (
              <svg
                className="budgetRing"
                viewBox="0 0 48 48"
                aria-hidden="true"
              >
                <circle cx="24" cy="24" r="19" fill="none" stroke="#e3eee9" />
                <circle
                  cx="24"
                  cy="24"
                  r="19"
                  pathLength="100"
                  strokeDasharray={Math.min(100, percent) + " 100"}
                  transform="rotate(-90 24 24)"
                  fill="none"
                  stroke={percent > 100 ? "#c74342" : "#119b76"}
                  strokeLinecap="round"
                />
              </svg>
            )}
          </>
        ) : (
          <>
            <strong>{amount(total(annual.filter((c) => !once(c.p))))}</strong>
            <small>{currency}</small>
          </>
        )}
      </article>
    </div>
  );
}
