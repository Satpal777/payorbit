import { checkDescription, screenText } from "./ai.ts";
import { validate, type Payment } from "./engine.ts";
export const maxBatch = 24;

export function messages(input: string, remaining: number) {
  if (input.length > 2400)
    throw Error("Use up to 2,400 characters per message.");
  if (!input.trim()) throw Error("Enter your expenses first.");
  input = screenText(input, 2400);
  const lines = input
    .trim()
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (remaining < 1) throw Error("Review your drafts first.");
  if (lines.length <= 6 && input.length <= 600)
    return [checkDescription(input)];
  if (lines.length > remaining)
    throw Error("Review your drafts first or send fewer lines.");
  // Preflight every chunk before the first network request.
  const chunks: string[] = [];
  for (const line of lines) {
    if (!/\d/.test(line))
      throw Error(
        "For long messages, put one complete expense with a numeric amount on each line.",
      );
    const last = chunks.at(-1);
    if (last && last.split("\n").length < 6 && last.length + line.length < 600)
      chunks[chunks.length - 1] += "\n" + line;
    else chunks.push(line);
  }
  if (chunks.length > 4)
    throw Error("Shorten the descriptions or split this into two messages.");
  return chunks.map(checkDescription);
}

export async function collect(
  chunks: string[],
  remaining: number,
  send: (text: string) => Promise<Payment[]>,
) {
  const items: Payment[] = [];
  for (const part of chunks) {
    const rows = await send(part);
    if (
      !Array.isArray(rows) ||
      !rows.length ||
      rows.length > 6 ||
      items.length + rows.length > remaining
    )
      throw Error(
        "This would exceed your batch. Review existing drafts or send fewer expenses.",
      );
    if (
      (chunks.length > 1 ||
        part.split("\n").filter((line) => /\d/.test(line)).length >
          rows.length) &&
      rows.length !== part.split("\n").length
    )
      throw Error(
        "The counts didn’t match. No drafts from this message were added. Use one complete payment per line.",
      );
    items.push(...rows);
  }
  validate({ items, budget: 1 });
  return items;
}
