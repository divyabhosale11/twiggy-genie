// The 8 tools, defined ONCE. The MCP server and the Genie agent both use this list,
// and every result is validated against its output schema before it leaves the server.
import { z } from "zod";
import type { User } from "@prisma/client";
import * as c from "./commerce";

const Dish = z.object({
  id: z.string(), name: z.string(), price: z.number(), spice_level: z.number(), veg_type: z.string(),
  prep_minutes: z.number(), eta_minutes: z.number(), rating: z.number(), allergens: z.array(z.string()),
});
const RestaurantInfo = z.object({
  id: z.string(), name: z.string(), cuisine: z.string(), city: z.string(), rating: z.number(),
  is_open: z.boolean(), description: z.string(),
});
const CartItem = z.object({ dish_id: z.string(), name: z.string(), quantity: z.number(), unit_price: z.number(), line_total: z.number() });
const Cart = z.object({
  restaurant_id: z.string().nullable(), restaurant_name: z.string().nullable(), items: z.array(CartItem),
  total: z.number(), eta_minutes: z.number().nullable(), requires_high_value_ack: z.boolean(),
});
const Order = z.object({
  order_id: z.string(), status: z.enum(["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"]),
  restaurant_name: z.string(), total: z.number(), eta_minutes: z.number(), minutes_remaining: z.number(),
  placed_at: z.string(), items: z.array(CartItem),
});

interface Tool { name: string; title: string; description: string; input: z.ZodObject<any>; output: z.ZodType; run: (u: User, a: any) => Promise<unknown> }
function tool<S extends z.ZodObject<any>, O extends z.ZodType>(t: Omit<Tool, "input" | "output" | "run"> & { input: S; output: O; run: (u: User, a: z.infer<S>) => Promise<unknown> }): Tool { return t; }

export const TOOLS: Tool[] = [
  tool({
    name: "search_restaurants", title: "Search restaurants and dishes",
    description: "Find open restaurants with dishes that match the filters. The user's diet and allergens are ALWAYS applied automatically. Use structured filters (spice, price, ETA) rather than free text; `query` is only a dish-name keyword such as 'biryani'. Results include dish ids you can pass to add_to_cart.",
    input: z.object({
      city: z.string().optional().describe("Defaults to the user's city"),
      cuisine: z.string().optional(), restaurant_name: z.string().optional().describe("Restaurant name or part of it, e.g. 'Masala Kitchen 17'"), query: z.string().optional().describe("Dish name keyword, e.g. 'paneer'"),
      veg_only: z.boolean().optional(), max_price: z.number().positive().optional().describe("Max price per dish in rupees"),
      min_rating: z.number().min(0).max(5).optional(), max_eta_minutes: z.number().positive().optional().describe("Max delivery time = prep + travel"),
      min_spice: z.number().int().min(1).max(5).optional(), max_spice: z.number().int().min(1).max(5).optional(),
      avoid_allergens: z.array(z.string()).optional().describe("Extra allergens the user mentioned in chat, e.g. ['peanut']"),
      include_closed: z.boolean().optional(), limit: z.number().int().min(1).max(20).optional(),
    }),
    output: z.object({ restaurants: z.array(RestaurantInfo.extend({ eta_minutes: z.number(), matching_dishes: z.array(Dish) })), total_matches: z.number(), note: z.string() }),
    run: (u, a) => c.searchRestaurants(u, a),
  }),
  tool({
    name: "get_menu", title: "Get a restaurant's menu",
    description: "Menu of one restaurant, already filtered to dishes that are safe for the user's diet and allergens.",
    input: z.object({ restaurant_id: z.string().describe("e.g. R012") }),
    output: z.object({ restaurant: RestaurantInfo, dishes: z.array(Dish), hidden_for_profile: z.number() }),
    run: (u, a) => c.getMenu(u, a.restaurant_id),
  }),
  tool({
    name: "add_to_cart", title: "Add or change a dish in the cart",
    description: "mode 'add' adds `quantity` more; mode 'set' sets the exact quantity (0 removes the dish). Rejected if the dish has the user's allergen, breaks their diet, or the restaurant is closed. A cart holds one restaurant; set replace_cart=true only after the user agrees to switch.",
    input: z.object({
      dish_id: z.string(), quantity: z.number().int().min(0).max(50).default(1), mode: z.enum(["add", "set"]).default("add"),
      replace_cart: z.boolean().default(false), avoid_allergens: z.array(z.string()).optional(),
    }),
    output: Cart, run: (u, a) => c.addToCart(u, a),
  }),
  tool({ name: "view_cart", title: "View the cart", description: "Current cart with total and ETA.", input: z.object({}), output: Cart, run: (u) => c.viewCart(u) }),
  tool({
    name: "preview_order", title: "Preview the order and get a confirmation id",
    description: "Validates the cart and returns the confirmation_id needed by place_order. Show the cart to the user and wait for an explicit 'yes' before placing.",
    input: z.object({}),
    output: Cart.extend({ confirmation_id: z.string(), expires_in_seconds: z.number() }),
    run: (u) => c.previewOrder(u),
  }),
  tool({
    name: "place_order", title: "Place the order",
    description: "Places the order. Requires the confirmation_id from preview_order for the unchanged cart. If the total is above Rs 2000 the user must confirm again, then pass high_value_ack=true.",
    input: z.object({ confirmation_id: z.string(), high_value_ack: z.boolean().default(false) }),
    output: Order, run: (u, a) => c.placeOrder(u, a),
  }),
  tool({
    name: "track_order", title: "Track an order",
    description: "Status PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY -> DELIVERED. Omit order_id for the latest order.",
    input: z.object({ order_id: z.string().optional() }), output: Order, run: (u, a) => c.trackOrder(u, a),
  }),
  tool({
    name: "cancel_order", title: "Cancel an order",
    description: "Only works while the order is PLACED, ACCEPTED or PREPARING.",
    input: z.object({ order_id: z.string() }), output: Order, run: (u, a) => c.cancelOrder(u, a),
  }),
];

export function toErrorPayload(e: unknown) {
  if (e instanceof c.ToolError) return { error: e.code, message: e.message };
  console.error(e);
  return { error: "INTERNAL", message: "Something went wrong on the server." };
}
export async function execute(name: string, user: User, rawArgs: unknown) {
  const t = TOOLS.find((x) => x.name === name);
  if (!t) throw new c.ToolError("UNKNOWN_TOOL", `No tool named ${name}.`);
  const p = t.input.safeParse(rawArgs ?? {});
  if (!p.success) throw new c.ToolError("BAD_INPUT", p.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
  return t.output.parse(await t.run(user, p.data));
}
