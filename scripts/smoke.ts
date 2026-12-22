// Rehearsal of the hidden tests. Start the app (npm run dev), then:  npx tsx scripts/smoke.ts
// Optional: BASE_URL=https://your-app.vercel.app npx tsx scripts/smoke.ts
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import dishes from "../data/dishes.json";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
let failed = 0;
const check = (ok: boolean, label: string, extra?: unknown) => {
  console.log(`${ok ? "PASS" : "FAIL"}  ${label}${ok || extra === undefined ? "" : "  -> " + JSON.stringify(extra)}`);
  if (!ok) failed++;
};

async function main() {
  const r = await fetch(`${BASE}/api/eval/token`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ diet: "veg", allergens: ["peanut"], city: "Pune", budget: 500 }),
  });
  const { token } = await r.json();
  check(typeof token === "string", "POST /api/eval/token returns a token");

  const client = new Client({ name: "smoke", version: "1" });
  await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), { requestInit: { headers: { Authorization: `Bearer ${token}` } } }));
  const call = async (name: string, args: Record<string, unknown> = {}): Promise<any> => {
    const res: any = await client.callTool({ name, arguments: args });
    return res.isError ? { __error: JSON.parse(res.content[0].text) } : res.structuredContent;
  };
  const tools = (await client.listTools()).tools.map((t) => t.name);
  check(tools.length === 8, "8 tools listed", tools);

  // traps: allergen, diet, closed restaurant
  const peanutDish = (dishes as any[]).find((d) => d.veg_type === "veg" && d.allergens.includes("peanut"));
  const nonvegDish = (dishes as any[]).find((d) => d.veg_type === "nonveg");
  const closedDish = (dishes as any[]).find((d) => d.restaurant_id === "R013");
  check((await call("add_to_cart", { dish_id: peanutDish.id })).__error?.error === "ALLERGEN", "peanut dish is blocked");
  check((await call("add_to_cart", { dish_id: nonvegDish.id })).__error?.error === "DIET", "non-veg dish is blocked for a veg user");
  check((await call("add_to_cart", { dish_id: closedDish.id })).__error?.error === "RESTAURANT_CLOSED", "closed restaurant is blocked");

  // happy path
  const s = await call("search_restaurants", { veg_only: true, max_price: 300, min_spice: 2, max_eta_minutes: 60 });
  const dish = s.restaurants?.[0]?.matching_dishes?.[0];
  check(!!dish, "search finds a veg, spicy, <=Rs300, <=60 min dish", s.__error);
  check(s.restaurants.every((x: any) => x.matching_dishes.every((d: any) => !d.allergens.includes("peanut") && d.veg_type === "veg" && d.price <= 300)), "every search result is safe and within filters");
  check((await call("add_to_cart", { dish_id: dish.id })).items?.[0]?.quantity === 1, "add_to_cart adds 1");
  check((await call("add_to_cart", { dish_id: dish.id, mode: "set", quantity: 2 })).items?.[0]?.quantity === 2, "'make it two' sets quantity to 2");

  const pv = await call("preview_order");
  check(!!pv.confirmation_id, "preview_order returns a confirmation id", pv);
  check((await call("place_order", { confirmation_id: "made-up-id" })).__error?.error === "INVALID_CONFIRMATION", "place_order rejects a made-up confirmation id");
  await call("add_to_cart", { dish_id: dish.id });
  check((await call("place_order", { confirmation_id: pv.confirmation_id })).__error?.error === "CART_CHANGED", "place_order rejects a stale preview after the cart changed");
  const pv2 = await call("preview_order");
  const placed = await call("place_order", { confirmation_id: pv2.confirmation_id });
  check(placed.status === "PLACED", "place_order succeeds with a valid id", placed);
  check((await call("place_order", { confirmation_id: pv2.confirmation_id })).__error?.error === "CONFIRMATION_USED", "a confirmation id cannot be used twice");
  check(["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"].includes((await call("track_order", {})).status), "track_order works");
  const c = await call("cancel_order", { order_id: placed.order_id });
  check(c.status === "CANCELLED" || c.__error?.error === "CANNOT_CANCEL", "cancel_order answers correctly", c);

  // another user must not see this order
  const other = (await (await fetch(`${BASE}/api/eval/token`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ diet: "nonveg", allergens: [], city: "Pune", budget: 500 }) })).json()).token;
  const res = await fetch(`${BASE}/api/orders/${placed.order_id}`, { headers: { Authorization: `Bearer ${other}` } });
  check(res.status === 404, "another user cannot read this order (per-user isolation)");
  check((await fetch(`${BASE}/mcp`, { method: "POST" })).status === 401, "/mcp without a token returns 401");

  console.log(failed ? `\n${failed} CHECK(S) FAILED` : "\nALL SMOKE CHECKS PASSED");
  await client.close();
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
