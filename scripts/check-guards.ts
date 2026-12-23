// Run: npx tsx scripts/check-guards.ts
import assert from "node:assert/strict";
import { guardPlaceOrder, userSaidYes } from "../src/lib/agentGuards";

const user = (t: string): any => ({ id: Math.random() + "", role: "user", parts: [{ type: "text", text: t }] });
const preview = (id: string): any => ({ id: Math.random() + "", role: "assistant", parts: [{ type: "tool-preview_order", state: "output-available", output: { confirmation_id: id } }, { type: "text", text: "Shall I place it?" }] });
const hvError: any = { id: "x", role: "assistant", parts: [{ type: "tool-place_order", state: "output-available", output: { error: "NEEDS_HIGH_VALUE_CONFIRMATION" } }] };

assert(userSaidYes("Yes, place the order.") && userSaidYes("haan kar do") && userSaidYes("ok"));
assert(!userSaidYes("no, make it two") && !userSaidYes("ok but cheaper") && !userSaidYes("add a lassi"));

// 1. no earlier preview -> blocked
assert.equal(guardPlaceOrder([user("order a biryani")], { confirmation_id: "P1" })?.error, "USER_CONFIRMATION_REQUIRED");
// 2. preview shown, user says yes -> allowed
assert.equal(guardPlaceOrder([user("biryani"), preview("P1"), user("yes")], { confirmation_id: "P1" }), null);
// 3. user did not say yes -> blocked
assert(guardPlaceOrder([user("biryani"), preview("P1"), user("make it two")], { confirmation_id: "P1" }));
// 4. id the user never saw (agent previewed again in the same turn) -> blocked
assert(guardPlaceOrder([user("biryani"), preview("P1"), user("yes")], { confirmation_id: "P2" }));
// 5. high value ack without having asked -> blocked; after asking + yes -> allowed
assert(guardPlaceOrder([user("x"), preview("P1"), user("yes")], { confirmation_id: "P1", high_value_ack: true }));
assert.equal(guardPlaceOrder([user("x"), preview("P1"), user("yes"), hvError, user("yes, I confirm")], { confirmation_id: "P1", high_value_ack: true }), null);
// 6. the model passes the ack on the first yes -> blocked; after the second yes -> allowed
assert(guardPlaceOrder([user("x"), preview("P1"), user("yes, place the order")], { confirmation_id: "P1", high_value_ack: true }));
const refused: any = { id: "r", role: "assistant", parts: [{ type: "tool-place_order", state: "output-available", output: { error: "USER_CONFIRMATION_REQUIRED" } }] };
assert.equal(guardPlaceOrder([user("x"), preview("P1"), user("yes"), refused, user("yes, I confirm")], { confirmation_id: "P1", high_value_ack: true }), null);
console.log("AGENT GUARD CHECKS PASSED");
