import { useRef, useEffect, useState } from "react";
import {
  ArrowUp,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  MessageCircleQuestion,
  X,
  Pencil,
} from "lucide-react";
import {
  sanitize,
  candidate,
  missing,
  toPayment,
  fromPayment,
  type Candidate,
} from "./assistant";
import { parseLine } from "./entry";
import { Logo } from "./logo";
import type { Payment } from "./engine";
import "./chat.css";
const errors: Record<number, string> = {
  400: "Check the message length and remove any sensitive details.",
  401: "Sign in again and retry.",
  403: "Access denied. Check your owner account and sign in again.",
  413: "Shorten your message and try again.",
  422: "AI couldn’t interpret this message safely. Try rephrasing it.",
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

type PartialDraft = { id: string; data: Candidate };
type Turn = { text: string; reply: string };
export function QuickEntry({
  api,
  open,
  review,
  batch,
  append,
  replace,
  clear,
  duplicate,
}: {
  api?: (path: string, body: unknown) => Promise<{ items: unknown[] }>;
  open: (p: Payment) => void;
  review: (rows: Payment[]) => void;
  batch: Payment[];
  append: (rows: Payment[]) => void;
  replace: (rows: Payment[]) => void;
  clear: () => void;
  duplicate: (row: Payment) => boolean;
}) {
  const [text, set] = useState(""),
    [pending, wait] = useState(false),
    [error, fail] = useState("");
  const [partials, setPartials] = useState<PartialDraft[]>([]),
    [target, select] = useState("");
  const [turns, update] = useState<Turn[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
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
  }, [turns, pending]);
  const partial = partials.find((p) => p.id === target);
  const ready = batch.find((p) => p.id === target);
  const focus = partial?.data ?? (ready ? fromPayment(ready) : undefined);
  const total = batch.length + partials.length;
  async function submit(confirmed = false) {
    if (lock.current || !text.trim()) return;
    fail("");
    try {
      const cleaned = sanitize(text);
      if (cleaned.masked && !confirmed) {
        setPreview(cleaned.text);
        return;
      }
      if (!api) {
        open(parseLine(cleaned.text));
        return;
      }
      if (total >= 24 && !focus)
        throw Error("Review or remove some drafts first (24 max).");
      lock.current = true;
      wait(true);
      setPreview(null);
      const result = await api("assist", {
        text: cleaned.text,
        consent: true,
        ...(focus ? { focus } : {}),
      });
      if (!alive.current) return;
      if (
        !Array.isArray(result.items) ||
        result.items.length > 12 ||
        (focus && result.items.length > 1)
      )
        throw Error("Unexpected reply");
      const rows = result.items.map(candidate);
      if (!rows.length) {
        update((old) =>
          [
            ...old,
            {
              text: cleaned.text,
              reply:
                "Tell me which expense you want to add, including whatever details you know.",
            },
          ].slice(-30),
        );
        set("");
        return;
      }
      if (total + rows.length - (focus ? 1 : 0) > 24)
        throw Error("Review or remove some drafts first (24 max).");
      const complete = rows.filter((p) => !missing(p).length).map(toPayment);
      const incomplete = rows
        .filter((p) => missing(p).length)
        .map((data) => ({ id: crypto.randomUUID(), data }));
      if (ready && incomplete.length)
        throw Error(
          "The correction is incomplete. Your original draft is unchanged.",
        );
      if (ready && complete.length) {
        const replacement = {
          ...ready,
          ...complete[0],
          id: ready.id,
        };
        replace(batch.map((p) => (p.id === ready.id ? replacement : p)));
      } else append(complete);
      setPartials((old) =>
        old.filter((p) => p.id !== partial?.id).concat(incomplete),
      );
      select(
        incomplete[0]?.id ??
          partials.find((p) => p.id !== partial?.id)?.id ??
          "",
      );
      update((old) =>
        [
          ...old,
          {
            text: cleaned.text,
            reply:
              (complete.length
                ? complete.length +
                  " draft" +
                  (complete.length === 1 ? "" : "s") +
                  " ready. "
                : "") +
              (incomplete.length
                ? "I need a few details. Select an item below to answer."
                : "Review, correct or keep adding expenses."),
          },
        ].slice(-30),
      );
      set("");
    } catch (err) {
      if (alive.current)
        fail(
          err instanceof DraftRequestError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Could not prepare the drafts. Try again.",
        );
    } finally {
      lock.current = false;
      if (alive.current) wait(false);
    }
  }
  function reset() {
    if (confirm("Clear the conversation and all unsaved drafts?")) {
      clear();
      setPartials([]);
      select("");
      update([]);
      set("");
      fail("");
      setPreview(null);
    }
  }
  return (
    <form
      className="chatForm betaChat"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className="betaHero">
        <div className="betaMark">
          <Sparkles size={22} />
        </div>
        <div>
          <div className="betaTitle">
            PayOrbit AI <span>Beta</span>
          </div>
          <small>Private expense assistant</small>
        </div>
        <button
          type="button"
          className="betaClear"
          disabled={pending}
          onClick={reset}
        >
          Clear
        </button>
      </div>
      <div className="betaStats">
        <span>
          <CheckCircle2 size={15} /> {batch.length} ready
        </span>
        <span>
          <MessageCircleQuestion size={15} /> {partials.length} need details
        </span>
        <span>{total}/24</span>
      </div>
      <div
        className="chatLog betaLog"
        role="log"
        aria-label="Expense chat"
        ref={log}
      >
        {!turns.length && (
          <div className="betaWelcome">
            <b>What did you spend today?</b>
            <p>
              Tell me about your payments in your own words. I’ll ask for
              anything missing.
            </p>
            <div className="betaChips">
              {[
                "Spent on petrol today",
                "I started a monthly subscription",
                "I have several payments to add",
              ].map((h) => (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    set(h);
                    setPreview(null);
                    fail("");
                  }}
                >
                  {h}
                </button>
              ))}
            </div>
          </div>
        )}
        {turns.map((turn, i) => (
          <div key={i}>
            <p className="sent">{turn.text}</p>
            <div className="reply">{turn.reply}</div>
          </div>
        ))}
        {pending && (
          <div className="reply" role="status">
            Preparing your expense drafts…
          </div>
        )}
      </div>
      {partials.length > 0 && (
        <section className="betaQueue" aria-label="Needs details">
          <small>NEEDS DETAILS</small>
          {partials.map((p) => (
            <div
              key={p.id}
              className={"betaItem " + (target === p.id ? "selected" : "")}
            >
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  select(p.id);
                  setPreview(null);
                }}
              >
                <b>
                  {p.data.name || "Unnamed expense"}{" "}
                  {p.data.amount
                    ? " · " + (p.data.currency || "") + " " + p.data.amount
                    : ""}
                </b>
                <small>What's the {missing(p.data).join(", ")}?</small>
              </button>
              <button
                type="button"
                title="Remove incomplete draft"
                disabled={pending}
                onClick={() => {
                  setPartials((old) => old.filter((x) => x.id !== p.id));
                  if (target === p.id) select("");
                  setPreview(null);
                }}
              >
                <X size={16} />
              </button>
            </div>
          ))}
        </section>
      )}
      {batch.length > 0 && (
        <section className="betaQueue" aria-label="Ready drafts">
          <small>READY TO REVIEW</small>
          {batch.map((p) => (
            <div
              className={"betaItem " + (target === p.id ? "selected" : "")}
              key={p.id}
            >
              <Logo {...p} />
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  select(p.id);
                  setPreview(null);
                }}
              >
                <b>
                  {p.name} · {p.currency} {p.amount / 100}
                </b>
                <small>
                  {p.date} · {p.rate}
                  {p.auto ? " · Autopay" : ""}
                  {duplicate(p) ? " · Possible duplicate" : ""}
                </small>
              </button>
              <button
                type="button"
                disabled={pending}
                title={"Correct " + p.name}
                onClick={() => {
                  select(p.id);
                  setPreview(null);
                }}
              >
                <Pencil size={16} />
              </button>
            </div>
          ))}
        </section>
      )}
      {focus && (
        <div className="betaFocus">
          Replying about <b>{focus.name || "this expense"}</b>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              select("");
              setPreview(null);
            }}
          >
            New expense <X size={14} />
          </button>
        </div>
      )}
      <label className="betaCompose">
        <span>
          {focus
            ? "Add missing details or correct this draft"
            : "Message PayOrbit AI"}
        </span>
        <textarea
          required
          autoFocus
          rows={3}
          disabled={pending}
          placeholder={
            focus
              ? "e.g. Monthly, on the 15th, autopay"
              : "e.g. Petrol ₹500 yesterday, lunch ₹250 today"
          }
          value={text}
          onChange={(e) => {
            set(e.target.value);
            fail("");
            setPreview(null);
          }}
        />
      </label>
      {preview && (
        <div className="betaMask">
          <b>Identifiers masked</b>
          <p>{preview}</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => void submit(true)}
          >
            Send masked message
          </button>
          <button type="button" onClick={() => setPreview(null)}>
            Edit message
          </button>
        </div>
      )}
      {error && (
        <div className="red" role="alert">
          {error}
        </div>
      )}
      <div className="chatActions">
        {batch.length > 0 && (
          <button
            type="button"
            className="outline"
            disabled={pending}
            onClick={() => {
              if (
                partials.length &&
                !confirm(
                  "Review complete drafts only? Unfinished expenses will not be saved.",
                )
              )
                return;
              review(batch);
            }}
          >
            Review {batch.length}
          </button>
        )}
        <button
          className="primary"
          disabled={pending || !text.trim() || !!preview}
        >
          {pending ? "Thinking…" : api ? "Send" : "Review payment"}{" "}
          <ArrowUp size={18} />
        </button>
      </div>
      <div className="betaPrivacy">
        <ShieldCheck size={17} />
        <small>
          {api
            ? "Cloudflare AI receives your screened message and, when selected, that draft’s fields. No saved payment history. Chat clears on close. Save only after review."
            : "Offline demo only. Live AI requires your signed-in account."}
        </small>
      </div>
    </form>
  );
}
