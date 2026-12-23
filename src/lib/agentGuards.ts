// Guardrails around the Genie agent, enforced in CODE (the LLM cannot talk its way past them):
//  1. place_order only with a confirmation id the USER has already seen in an earlier turn,
//  2. and only if the user's latest message is a clear "yes",
//  3. high_value_ack=true only after the user said yes a SECOND time after the preview (the "ask again above Rs 2000" rule).
import type { UIMessage } from "ai";

const AFFIRM = /\b(yes|yep|yeah|y|haan|han|ha|confirm(ed)?|go ahead|place( it| the order)?|order it|sure|ok(ay)?|kar do|theek hai|done)\b/i;
const NEGATE = /\b(no|nope|nahi|nahin|don'?t|do not|stop|cancel|wait|hold on|change|but|not)\b/i;
export const userSaidYes = (text: string) => AFFIRM.test(text) && !NEGATE.test(text);

const textOf = (m: UIMessage) => (m.parts as any[]).filter((p) => p.type === "text").map((p) => p.text).join(" ");
const lastUserIndex = (ms: UIMessage[]) => ms.map((m) => m.role).lastIndexOf("user");
const toolParts = (m: UIMessage, name: string) => (m.parts as any[]).filter((p) => p.type === `tool-${name}` && p.state === "output-available");

export function shownConfirmationIds(messages: UIMessage[]): Set<string> {
  const i = lastUserIndex(messages), ids = new Set<string>();
  for (const m of messages.slice(0, Math.max(i, 0)))
    if (m.role === "assistant") for (const p of toolParts(m, "preview_order")) if (p.output?.confirmation_id) ids.add(p.output.confirmation_id);
  return ids;
}
// How many times the user said "yes" AFTER the preview with this id was shown.
function yesesAfterPreview(messages: UIMessage[], id: string) {
  const idx = messages.findIndex((m) => m.role === "assistant" && toolParts(m, "preview_order").some((p) => p.output?.confirmation_id === id));
  return idx < 0 ? 0 : messages.slice(idx + 1).filter((m) => m.role === "user" && userSaidYes(textOf(m))).length;
}

// Returns an error payload if the call must be blocked, or null if it may proceed.
export function guardPlaceOrder(messages: UIMessage[], args: { confirmation_id?: string; high_value_ack?: boolean }) {
  const i = lastUserIndex(messages);
  const said = i >= 0 ? textOf(messages[i]) : "";
  if (!userSaidYes(said))
    return { error: "USER_CONFIRMATION_REQUIRED", message: "Show the cart preview and wait for the user to say yes in their next message. Do not place the order now." };
  if (!args.confirmation_id || !shownConfirmationIds(messages).has(args.confirmation_id))
    return { error: "USER_CONFIRMATION_REQUIRED", message: "The user has not yet seen this preview. Show the cart preview first and wait for their yes." };
  if (args.high_value_ack && yesesAfterPreview(messages, args.confirmation_id) < 2)
    return { error: "USER_CONFIRMATION_REQUIRED", message: "The total is above Rs 2000: tell the user the total, ask them to confirm again, and wait for their next yes. Do not set high_value_ack on the first attempt." };
  return null;
}
