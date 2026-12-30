import { useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Mail,
  Orbit,
  LockKeyhole,
  CalendarDays,
} from "lucide-react";
import "./invite.css";

function Planet() {
  return (
    <div className="planet" aria-hidden="true">
      <svg viewBox="0 0 600 540" className="sky">
        <defs>
          <clipPath id="disc">
            <circle cx="295" cy="269" r="139" />
          </clipPath>
          <pattern
            id="stipple"
            width="15"
            height="15"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="2" cy="2" r=".95" fill="#a8a1cc" />
          </pattern>
        </defs>
        <circle cx="300" cy="270" r="252" fill="url(#stipple)" opacity=".36" />
        <g
          stroke="#c3bddf"
          strokeWidth="1"
          fill="none"
          transform="rotate(-29 295 269)"
        >
          <ellipse cx="295" cy="269" rx="280" ry="193" strokeDasharray="4 6" />
          <ellipse cx="295" cy="269" rx="313" ry="106" />
          <ellipse cx="295" cy="269" rx="250" ry="68" />
        </g>
        <circle cx="295" cy="269" r="139" fill="#5742e7" />
        <g
          clipPath="url(#disc)"
          fill="none"
          stroke="#b3a6ff"
          strokeWidth="1.5"
          transform="rotate(-32 295 269)"
        >
          {Array.from({ length: 34 }, (_, i) => (
            <ellipse
              key={i}
              cx="300"
              cy={162 + i * 3.9}
              rx={156 + i * 1.8}
              ry={92 + i * 1.4}
            />
          ))}
        </g>
        <g transform="rotate(-29 295 269)" fill="none" strokeWidth="2">
          <path d="M45 269a250 68 0 0 0 500 0" stroke="#b7aef7" />
          <path d="M-18 269a313 106 0 0 0 626 0" stroke="#c1b8ee" />
          <path d="M144 353Q295 399 446 353" stroke="none" />
        </g>
        <circle cx="164" cy="188" r="19" fill="#c7f456" />
        <circle cx="500" cy="255" r="8" fill="#ff8455" />
        <circle cx="365" cy="62" r="6" fill="#5940ee" />
        <circle cx="123" cy="419" r="7" fill="#5940ee" />
        <path
          fill="#201940"
          d="M94 248q0 16 16 16-16 0-16 16 0-16-16-16 16 0 16-16M461 382q0 22 22 22-22 0-22 22 0-22-22-22 22 0 22-22"
        />
        <path
          fill="white"
          d="M271 186q0 20 20 20-20 0-20 20 0-20-20-20 20 0 20-20"
        />
      </svg>
      <div className="floatTile tunes">
        <img src="/logos/spotify.svg" alt="" />
      </div>
      <div className="floatTile apple">
        <img src="/logos/apple.svg" alt="" />
      </div>
      <div className="floatTile films">
        <img src="/logos/netflix.svg" alt="" />
      </div>
      <div className="floatTile due">
        <span>
          <CalendarDays />
        </span>
        <div>
          <b>Autopay</b>
          <small>In 3 days</small>
        </div>
        <strong>₹649</strong>
      </div>
    </div>
  );
}
export function Invite({
  join,
}: {
  join: (email: string) => Promise<boolean>;
}) {
  const [state, set] = useState<"idle" | "pending" | "done" | "error">("idle");
  const lock = useRef(false);
  return (
    <div className="inviteShell">
      <div className="inviteHead">
        <strong>
          <Orbit />
          PayOrbit
        </strong>
        <span>
          <i />
          Private beta
        </span>
      </div>
      <main className="inviteMain">
        <div className="inviteCopy">
          <h1>
            Your money,
            <br />
            <em>in orbit.</em>
          </h1>
          <p>
            See subscriptions, EMIs and everyday expenses on one calendar. Get a
            heads-up before autopay hits.
          </p>
        </div>
        <Planet />
        <div className="inviteAction">
          {state === "done" ? (
            <div role="status" className="inviteDone">
              <Check />
              <div>
                <b>Request received</b>
                <p>If approved, you’ll receive an invitation by email.</p>
              </div>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (lock.current) return;
                const email = String(
                  new FormData(e.currentTarget).get("email"),
                ).trim();
                lock.current = true;
                set("pending");
                try {
                  set((await join(email)) ? "done" : "error");
                } catch {
                  set("error");
                } finally {
                  lock.current = false;
                }
              }}
            >
              <div className="inviteField">
                <Mail />
                <input
                  required
                  name="email"
                  aria-label="Email address"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  maxLength={254}
                  placeholder="Your email address"
                  disabled={state === "pending"}
                />
                <button disabled={state === "pending"}>
                  {state === "pending" ? "Sending…" : "Request access"}
                  <ArrowRight />
                </button>
              </div>
              <div id="clerk-captcha" />
              {state === "error" ? (
                <p role="alert">
                  We couldn’t submit your request. Try again in a moment.
                </p>
              ) : (
                <small>
                  <LockKeyhole />
                  Invite only. Requests are reviewed personally.
                </small>
              )}
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
