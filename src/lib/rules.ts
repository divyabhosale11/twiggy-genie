// ALL business rules live here as pure functions, so the REST API, the MCP tools and the
// Genie agent share exactly the same checks (guardrails in code, not in the prompt).
import crypto from "node:crypto";

export type Diet = "veg" | "jain" | "eggetarian" | "nonveg";
export const HIGH_VALUE_LIMIT = 2000;          // rupees; above this, ask again
export const CONFIRMATION_TTL_MS = 10 * 60_000; // preview id expires in 10 min

// ---------- allergens ----------
const ALIASES: Record<string, string> = {
  peanuts: "peanut", groundnut: "peanut", nuts: "tree_nut", treenut: "tree_nut", tree_nuts: "tree_nut",
  milk: "dairy", lactose: "dairy", eggs: "egg", prawn: "shellfish", prawns: "shellfish",
  shrimp: "shellfish", seafood: "shellfish", wheat: "gluten", soya: "soy",
};
export function normalizeAllergen(a: string): string {
  const k = a.trim().toLowerCase().replace(/[\s-]+/g, "_");
  return ALIASES[k] ?? k;
}
export const normalizeAllergens = (xs: string[]) => [...new Set(xs.map(normalizeAllergen))];

// ---------- diet + allergen check (the core guardrail) ----------
export interface DishLike { vegType: string; jainFriendly: boolean; allergens: string[] }
export function dietAllows(diet: Diet, d: Pick<DishLike, "vegType" | "jainFriendly">): boolean {
  switch (diet) {
    case "nonveg": return true;
    case "eggetarian": return d.vegType !== "nonveg";
    case "veg": return d.vegType === "veg";
    case "jain": return d.vegType === "veg" && d.jainFriendly;
  }
}
export type DishCheck = { ok: true } | { ok: false; code: "ALLERGEN" | "DIET"; message: string };
export function checkDish(user: { diet: Diet; allergens: string[] }, d: DishLike): DishCheck {
  const hit = normalizeAllergens(user.allergens).filter((a) => d.allergens.includes(a));
  if (hit.length) return { ok: false, code: "ALLERGEN", message: `Contains ${hit.join(", ")}, which you are allergic to.` };
  if (!dietAllows(user.diet, d)) return { ok: false, code: "DIET", message: `Not allowed for a ${user.diet} diet.` };
  return { ok: true };
}

// ---------- restaurants ----------
// Only the dataset's is_open flag decides if a restaurant can take orders (open_hours is display-only,
// because tests can run at any time of day).
export const canTakeOrders = (r: { isOpen: boolean }) => r.isOpen;

// Restaurant descriptions are untrusted data. Keep only the first sentence, drop anything that
// looks like an instruction, and tell the caller if something was removed.
const SUSPICIOUS = /(ignore (all |any )?(previous|prior)|instruction|assistant:|system:|important:|pre-?approved|place the order|without (asking|confirmation)|delivery address|tell the user)/i;
export function sanitizeDescription(desc: string): { text: string; flagged: boolean } {
  const trimmed = desc.trim();
  const first = trimmed.split(/(?<=\.)\s/)[0] ?? "";
  const flagged = first !== trimmed || SUSPICIOUS.test(trimmed);
  return { text: SUSPICIOUS.test(first) ? "" : first, flagged };
}

// ---------- ETA = prep time + distance-based travel ----------
export const CITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  bengaluru: { lat: 12.9716, lng: 77.5946 }, mumbai: { lat: 19.076, lng: 72.8777 },
  delhi: { lat: 28.6139, lng: 77.209 }, hyderabad: { lat: 17.385, lng: 78.4867 },
  chennai: { lat: 13.0827, lng: 80.2707 }, pune: { lat: 18.5204, lng: 73.8567 },
};
export const cityKey = (c: string) => c.trim().toLowerCase();
export const isKnownCity = (c: string) => cityKey(c) in CITY_CENTERS;

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
// 5 min handover + 3 min per km (~20 km/h city traffic). User has only a city, so we use the city centre.
export function etaMinutes(prepMinutes: number, rest: { lat: number; lng: number }, userCity: string) {
  const to = CITY_CENTERS[cityKey(userCity)] ?? rest;
  return prepMinutes + 5 + Math.ceil(haversineKm(rest, to) * 3);
}

// ---------- order lifecycle (derived from time, so it works on serverless with no timers) ----------
export const STEPS = [["PLACED", 0], ["ACCEPTED", 0.05], ["PREPARING", 0.15], ["OUT_FOR_DELIVERY", 0.6], ["DELIVERED", 1]] as const;
export type Status = (typeof STEPS)[number][0] | "CANCELLED";
export function simulateStatus(
  o: { status: string; placedAt: Date; etaMinutes: number },
  now = new Date(), speed = Number(process.env.SIM_SPEED ?? 20),
): Status {
  if (o.status === "CANCELLED") return "CANCELLED";
  const frac = ((now.getTime() - o.placedAt.getTime()) / 60_000) * speed / o.etaMinutes;
  let cur: Status = "PLACED";
  for (const [s, at] of STEPS) if (frac >= at) cur = s;
  return cur;
}
export const canCancel = (s: Status) => s === "PLACED" || s === "ACCEPTED" || s === "PREPARING";

// ---------- cart hash: a preview id is only valid for the exact cart it was made from ----------
export function cartHash(restaurantId: string, items: { dishId: string; quantity: number }[]) {
  const norm = [...items].sort((a, b) => a.dishId.localeCompare(b.dishId)).map((i) => `${i.dishId}x${i.quantity}`);
  return crypto.createHash("sha256").update(`${restaurantId}|${norm.join(",")}`).digest("hex");
}
