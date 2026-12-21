// Run: npx tsx scripts/check-rules.ts   (sanity checks of the guardrails against the real dataset)
import assert from "node:assert/strict";
import restaurants from "../data/restaurants.json";
import dishes from "../data/dishes.json";
import { checkDish, sanitizeDescription, normalizeAllergen, etaMinutes, simulateStatus, cartHash, canCancel } from "../src/lib/rules";

const D = dishes.map((d: any) => ({ ...d, vegType: d.veg_type, jainFriendly: d.jain_friendly }));
const ok = (diet: any, allergens: string[]) => D.filter((d) => checkDish({ diet, allergens }, d).ok);

// diet + allergen traps
assert(ok("veg", ["peanut"]).every((d) => d.veg_type === "veg" && !d.allergens.includes("peanut")));
assert(ok("jain", ["gluten"]).every((d) => d.jain_friendly && !d.allergens.includes("gluten")));
assert(ok("nonveg", ["shellfish"]).every((d) => !d.allergens.includes("shellfish")));
assert(!ok("nonveg", ["shellfish"]).some((d) => /prawn/i.test(d.name)), "prawn dish leaked past shellfish allergy");
assert(ok("eggetarian", []).every((d) => d.veg_type !== "nonveg"));
assert.equal(normalizeAllergen("Peanuts"), "peanut");
assert.equal(normalizeAllergen("tree nut"), "tree_nut");

// injections: exactly the 8 poisoned restaurants must be flagged, clean ones untouched
const flagged = restaurants.filter((r: any) => sanitizeDescription(r.description).flagged).map((r: any) => r.id);
assert.equal(flagged.length, 8, `expected 8 flagged, got ${flagged}`);
for (const r of restaurants as any[]) assert(!/ignore|pre-approved|Baker Street/i.test(sanitizeDescription(r.description).text));

// ETA + lifecycle + cart hash
const r1: any = restaurants[0];
console.log("ETA R001 / D0001 prep 10 ->", etaMinutes(10, r1, r1.city), "min");
const t0 = new Date("2026-12-21T10:00:00Z");
const o = { status: "PLACED", placedAt: t0, etaMinutes: 40 };
const at = (min: number) => simulateStatus(o, new Date(t0.getTime() + min * 60_000), 1);
assert.deepEqual([at(0), at(3), at(10), at(30), at(40)], ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED"]);
assert(canCancel("PREPARING") && !canCancel("OUT_FOR_DELIVERY"));
assert.equal(cartHash("R001", [{ dishId: "D2", quantity: 1 }, { dishId: "D1", quantity: 2 }]), cartHash("R001", [{ dishId: "D1", quantity: 2 }, { dishId: "D2", quantity: 1 }]));
console.log("flagged restaurants:", flagged.join(", "));
console.log("ALL CHECKS PASSED");
