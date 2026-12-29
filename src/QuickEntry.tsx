import { looksLikeJson, jsonDrafts } from "./jsonEntry";
import { localDrafts } from "./localDrafts";
import { useRef, useEffect, useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { messages, collect, maxBatch } from "./batch";
import { Logo } from "./logo";
import "./chat.css";
import { parseLine } from "./entry";
import type { Payment } from "./engine";

const errors: Record<number, string> = {
  400: "Check the message length and remove any sensitive details.",
  401: "Sign in again and retry.",
  403: "Access denied. Check your owner account and sign in again.",
  413: "Shorten your message and try again.",
  422: "AI returned incomplete or invalid drafts. Try one payment with its amount and start date.",
  429: "Too many requests. Wait one minute before retrying.",
  500: "The AI request limiter failed. Check the AI_LIMIT binding in Cloudflare.",
  502: "Cloudflare AI could not complete the request. Check Workers AI usage and availability.",
  503: "AI is unavailable. Check the AI binding on the deployed Worker.",
};
export class DraftRequestError extends Error {
  readonly status: number;
  constructor(status: number, issue?: string | null) {
    const detail =
      status !== 422
        ? undefined
        : issue === "empty"
          ? "AI found no complete payments. Include a start date for each plan."
          : issue === "format"
            ? "AI returned unreadable data. Switch to Local to review a formatted entry."
            : issue === "invalid"
              ? "A payment failed validation. Check currency, amount, recurrence and date."
              : undefined;
    super(
      (detail ?? errors[status] ?? "The draft request failed.") +
        " (" +
        status +
        ")",
    );
    this.status = status;
  }
}

type Turn = { text: string; ids: string[] };
export function QuickEntry({
  api,
  open,
  review,
  batch,
  append,
  clear,
  duplicate,
}: {
  api?: (path: string, body: unknown) => Promise<{ items: Payment[] }>;
  open: (p: Payment) => void;
  review: (batch: Payment[]) => void;
  batch: Payment[];
  append: (rows: Payment[]) => void;
  clear: () => void;
  duplicate: (row: Payment) => boolean;
}) {
  const [text, set] = useState(""),
    [ai, choose] = useState(false),
    [pending, wait] = useState(false),
    [error, fail] = useState("");
  const [turns, update] = useState<Turn[]>([]);
  const log = useRef<HTMLDivElement>(null),
    alive = useRef(true),
    lock = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [turns, pending, ai]);
  const left = maxBatch - batch.length;
  const json = looksLikeJson(text);
  async function submit() {
    if (lock.current) return;
    fail("");
    try {
      if (json) {
        const rows = jsonDrafts(text, left);
        if (api) {
          choose(true);
          update((old) =>
            [
              ...old,
              {
                text: "Local JSON import · " + rows.length + " payments",
                ids: rows.map((p) => p.id),
              },
            ].slice(-maxBatch),
          );
        }
        set("");
        review([...batch, ...rows]);
        return;
      }
      if (!ai || !api) {
        const rows =
          text.length <= 600 && text.trim().split(/\r?\n/).length <= 6
            ? localDrafts(text)
            : await collect(
                messages(text, left),
                left,
                async (part) => localDrafts(part) ?? [],
              ).catch(() => null);
        if (rows) {
          if (api) {
            choose(true);
            update([{ text, ids: rows.map((p) => p.id) }]);
            set("");
          }
          review(rows);
          return;
        }
        if (text.trim().includes("\n"))
          throw Error(
            "Use one payment per line, like Rent ₹500 monthly autopay from 2027-01-01",
          );
        open(parseLine(text));
        return;
      }
      const chunks = messages(text, left);
      lock.current = true;
      wait(true);
      let requestFailed = false;
      try {
        const rows = await collect(chunks, left, async (part) => {
          if (!alive.current) throw Error();
          try {
            return (await api("drafts", { text: part, consent: true })).items;
          } catch (err) {
            requestFailed = true;
            throw err;
          }
        });
        if (!alive.current) return;
        append(rows);
        update((old) =>
          [...old, { text: text.trim(), ids: rows.map((r) => r.id) }].slice(
            -maxBatch,
          ),
        );
        set("");
      } catch (err) {
        if (err instanceof DraftRequestError) {
          const local = [422, 429, 502, 503].includes(err.status)
            ? await collect(
                chunks,
                left,
                async (part) => localDrafts(part) ?? [],
              ).catch(() => null)
            : null;
          if (local) {
            fail(
              "AI couldn’t process this message. You can add these drafts locally instead.",
            );
            setFallback(local);
          } else fail(err.message);
        } else
          fail(
            requestFailed
              ? "Could not reach AI assist. Your earlier drafts are safe."
              : (err as Error).message,
          );
      } finally {
        lock.current = false;
        wait(false);
      }
    } catch (err) {
      fail((err as Error).message);
    }
  }
  const [fallback, setFallback] = useState<Payment[] | null>(null);
  function reset() {
    if (confirm("Clear this chat and all unsaved drafts?")) {
      clear();
      update([]);
      set("");
      fail("");
      setFallback(null);
    }
  }
  return (
    <form
      className="chatForm"
      onSubmit={(e) => {
        e.preventDefault();
        setFallback(null);
        void submit();
      }}
    >
      {api && (
        <div className="entrySwitch">
          {["Local", "AI assist"].map((label, i) => (
            <button
              type="button"
              key={label}
              disabled={pending || (!i && batch.length > 0)}
              aria-pressed={ai === !!i}
              onClick={() => {
                choose(!!i);
                fail("");
                setFallback(null);
              }}
            >
              {i === 1 && <Sparkles />}
              {label}
            </button>
          ))}
        </div>
      )}
      {ai && (
        <>
          <div className="chatHeader">
            <b>
              {batch.length} / {maxBatch} drafts
            </b>
            <button
              type="button"
              disabled={pending || (!turns.length && !text)}
              onClick={reset}
            >
              Clear chat
            </button>
          </div>
          <div
            className="chatLog"
            role="log"
            aria-label="Expense chat"
            ref={log}
          >
            {!turns.length && (
              <div className="reply">
                Add several expenses together or keep sending messages. For more
                than six, put one complete payment on each line. You can also
                paste a JSON array for local review.
              </div>
            )}
            {turns.map((turn, i) => {
              const active = batch.filter((p) => turn.ids.includes(p.id));
              return (
                <div key={i}>
                  <p className="sent">{turn.text}</p>
                  <div className="reply">
                    {active.length
                      ? active.map((p) => (
                          <div className="draftLine" key={p.id}>
                            <Logo {...p} />
                            <span>
                              {p.name}
                              <small>
                                {p.date} · {p.rate}
                                {p.auto ? " · Autopay" : ""}
                              </small>
                              {duplicate(p) && (
                                <small className="red">
                                  Possible duplicate
                                </small>
                              )}
                            </span>
                            <b>
                              {p.currency} {p.amount / 100}
                            </b>
                          </div>
                        ))
                      : "Drafts removed"}
                  </div>
                </div>
              );
            })}
            {pending && <div className="reply">Preparing drafts…</div>}
          </div>
        </>
      )}
      <label>
        {ai
          ? "New expenses"
          : "Enter a payment or use one formatted line per expense."}
        <textarea
          required
          autoFocus
          disabled={pending || !left}
          rows={ai ? 3 : 4}
          placeholder={
            ai
              ? "Lunch ₹240 today\nMusic ₹99 monthly autopay from 2027-01-05"
              : "Rent ₹500 monthly autopay from 2027-01-01\nLunch ₹90 today"
          }
          value={text}
          onChange={(e) => {
            set(e.target.value);
            fail("");
            setFallback(null);
          }}
        />
      </label>
      {ai && (
        <small>
          {json
            ? "JSON is checked on this device and stays out of AI."
            : "Cloudflare AI receives only your new message, in up to four requests."}
          Leave out account details and PINs. Edit earlier drafts in Review.
          Chat clears on close. Nothing saves until you tap Save.
        </small>
      )}
      {error && (
        <div className="red" role="alert">
          {error}
        </div>
      )}
      {fallback && (
        <button
          type="button"
          className="outline"
          onClick={() => {
            const rows = fallback;
            if (!rows || rows.length > left) {
              fail("Review your existing drafts first.");
              return;
            }
            append(rows);
            update((old) =>
              [...old, { text, ids: rows.map((p) => p.id) }].slice(-maxBatch),
            );
            set("");
            fail("");
            setFallback(null);
          }}
        >
          Add locally
        </button>
      )}
      <div className="chatActions">
        {ai && batch.length > 0 && (
          <button
            type="button"
            className="outline"
            disabled={pending}
            onClick={() => review(batch)}
          >
            Review {batch.length}
          </button>
        )}
        {left > 0 && (
          <button className="primary" disabled={pending}>
            {pending
              ? "Preparing…"
              : json
                ? "Review JSON"
                : ai
                  ? "Send to AI"
                  : "Review payment"}{" "}
            <ArrowRight />
          </button>
        )}
      </div>
    </form>
  );
}
