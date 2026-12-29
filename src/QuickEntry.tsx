import { useState } from "react";
import { ArrowRight, Sparkles } from "lucide-react";
import { checkDescription } from "./ai";
import { parseLine } from "./entry";
import type { Payment } from "./engine";

const messages: Record<number, string> = {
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
  constructor(status: number) {
    super(
      (messages[status] ?? "The draft request failed.") + " (" + status + ")",
    );
  }
}

export function QuickEntry({
  api,
  open,
  review,
}: {
  api?: (path: string, body: unknown) => Promise<{ items: Payment[] }>;
  open: (p: Payment) => void;
  review: (batch: Payment[]) => void;
}) {
  const [text, set] = useState(""),
    [ai, choose] = useState(false),
    [pending, wait] = useState(false),
    [error, fail] = useState("");
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (pending) return;
        fail("");
        try {
          if (!ai || !api) {
            open(parseLine(text));
            return;
          }
          const clean = checkDescription(text);
          wait(true);
          try {
            const data = await api("drafts", { text: clean, consent: true });
            review(data.items);
          } catch (error) {
            fail(
              error instanceof DraftRequestError
                ? error.message
                : "Could not reach AI assist. Check your connection or try local entry.",
            );
          } finally {
            wait(false);
          }
        } catch (e) {
          fail((e as Error).message);
        }
      }}
    >
      {api && (
        <div className="entrySwitch">
          {["Local", "AI assist"].map((label, i) => (
            <button
              type="button"
              key={label}
              disabled={pending}
              aria-pressed={ai === !!i}
              onClick={() => {
                choose(!!i);
                fail("");
              }}
            >
              {i === 1 && <Sparkles />}
              {label}
            </button>
          ))}
        </div>
      )}
      <label>
        {ai
          ? "Describe up to six payments"
          : "Enter one payment, then review before saving."}
        <textarea
          required
          autoFocus
          rows={4}
          disabled={pending}
          maxLength={600}
          placeholder={
            ai
              ? "Petrol ₹500 today, Swiggy ₹350 yesterday and Netflix ₹649 monthly on the 15th autopay"
              : "Netflix 649 monthly on the 15th autopay via HDFC"
          }
          value={text}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {ai && (
        <small>
          Only this message and today’s date go to Cloudflare Workers AI. Leave
          out account numbers, PINs and passwords. Review each draft before
          saving.
        </small>
      )}
      {error && (
        <div role="alert" className="red">
          {error}
        </div>
      )}
      <button disabled={pending} className="primary wide">
        {pending
          ? "Preparing drafts…"
          : ai
            ? "Send to AI for review"
            : "Review payment"}{" "}
        <ArrowRight />
      </button>
    </form>
  );
}
