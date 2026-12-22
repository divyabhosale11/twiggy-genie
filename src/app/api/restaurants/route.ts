import { route } from "@/lib/http";
import { execute } from "@/lib/tools";

// GET /api/restaurants?cuisine=Biryani&veg_only=true&max_price=300&max_eta_minutes=40&min_rating=4
const NUM = ["max_price", "min_rating", "max_eta_minutes", "min_spice", "max_spice", "limit"];
const BOOL = ["veg_only", "include_closed"];
export const GET = route(async (user, req) => {
  const q = new URL(req.url).searchParams, args: Record<string, unknown> = {};
  for (const [k, v] of q) args[k] = NUM.includes(k) ? Number(v) : BOOL.includes(k) ? v === "true" : k === "avoid_allergens" ? v.split(",") : v;
  return execute("search_restaurants", user, args);
});
