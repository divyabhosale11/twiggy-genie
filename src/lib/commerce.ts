// The commerce service. REST routes, MCP tools and the Genie agent ALL call these functions,
// so every guardrail below applies no matter which door the request comes through.
import type { Dish, Order, Prisma, Restaurant, User } from "@prisma/client";
import { db } from "./db";
import {
  canCancel, canTakeOrders, cartHash, checkDish, CONFIRMATION_TTL_MS, etaMinutes, HIGH_VALUE_LIMIT,
  isKnownCity, normalizeAllergens, sanitizeDescription, simulateStatus, type Diet,
} from "./rules";

export class ToolError extends Error {
  constructor(public code: string, message: string) { super(message); }
  get status() { return this.code.endsWith("NOT_FOUND") ? 404 : ["ALLERGEN", "DIET"].includes(this.code) ? 403 : 400; }
}
const MAX_QTY = 50;
const rulesFor = (u: User, avoid: string[] = []) => ({ diet: u.diet as Diet, allergens: normalizeAllergens([...u.allergens, ...avoid]) });
const dishOut = (d: Dish, eta: number) => ({
  id: d.id, name: d.name, price: d.price, spice_level: d.spiceLevel, veg_type: d.vegType,
  prep_minutes: d.prepMinutes, eta_minutes: eta, rating: d.rating, allergens: d.allergens,
});
// Descriptions are untrusted: only the sanitized first sentence ever leaves this file.
const restInfo = (r: Restaurant) => ({
  id: r.id, name: r.name, cuisine: r.cuisine, city: r.city, rating: r.rating, is_open: r.isOpen,
  description: sanitizeDescription(r.description).text,
});

// ---------------- search + menu ----------------
export interface SearchFilters {
  city?: string; cuisine?: string; restaurant_name?: string; query?: string; veg_only?: boolean; max_price?: number; min_rating?: number;
  max_eta_minutes?: number; min_spice?: number; max_spice?: number; avoid_allergens?: string[];
  include_closed?: boolean; limit?: number;
}
export async function searchRestaurants(user: User, f: SearchFilters) {
  const city = f.city ?? user.city;
  if (!isKnownCity(city)) throw new ToolError("UNKNOWN_CITY", `Unknown city '${city}'. Use Bengaluru, Mumbai, Delhi, Hyderabad, Chennai or Pune.`);
  const rules = rulesFor(user, f.avoid_allergens); // profile allergens/diet are ALWAYS applied
  const words = (f.query ?? "").toLowerCase().split(/\s+/).filter(Boolean)
    .map((w) => (w.length > 3 ? w.replace(/(es|s)$/, "") : w)); // "biryanis" -> "biryani"
  const rests = await db.restaurant.findMany({
    where: {
      city: { equals: city, mode: "insensitive" },
      ...(f.restaurant_name && { name: { contains: f.restaurant_name, mode: "insensitive" as const } }),
      ...(f.cuisine && { cuisine: { equals: f.cuisine, mode: "insensitive" as const } }),
      ...(f.min_rating != null && { rating: { gte: f.min_rating } }),
      ...(f.include_closed ? {} : { isOpen: true }),
    },
    include: { dishes: true },
  });
  const found = [];
  for (const r of rests) {
    const dishes = r.dishes
      .filter((d) =>
        checkDish(rules, d).ok &&
        (!f.veg_only || d.vegType === "veg") &&
        (f.max_price == null || d.price <= f.max_price) &&
        (f.min_spice == null || d.spiceLevel >= f.min_spice) &&
        (f.max_spice == null || d.spiceLevel <= f.max_spice) &&
        words.every((w) => `${d.name} ${r.cuisine}`.toLowerCase().includes(w)))
      .map((d) => ({ d, eta: etaMinutes(d.prepMinutes, r, user.city) }))
      .filter((x) => f.max_eta_minutes == null || x.eta <= f.max_eta_minutes)
      .sort((a, b) => b.d.rating - a.d.rating);
    if (!dishes.length) continue;
    found.push({ ...restInfo(r), eta_minutes: Math.min(...dishes.map((x) => x.eta)), matching_dishes: dishes.slice(0, 5).map((x) => dishOut(x.d, x.eta)) });
  }
  found.sort((a, b) => b.rating - a.rating || a.eta_minutes - b.eta_minutes);
  return {
    restaurants: found.slice(0, Math.min(f.limit ?? 10, 20)),
    total_matches: found.length,
    note: "Dishes unsafe for the user's diet or allergens are already excluded.",
  };
}

export async function getMenu(user: User, restaurantId: string) {
  const r = await db.restaurant.findUnique({ where: { id: restaurantId }, include: { dishes: true } });
  if (!r) throw new ToolError("RESTAURANT_NOT_FOUND", `No restaurant with id ${restaurantId}.`);
  const rules = rulesFor(user);
  const safe = r.dishes.filter((d) => checkDish(rules, d).ok);
  return {
    restaurant: restInfo(r),
    dishes: safe.map((d) => dishOut(d, etaMinutes(d.prepMinutes, r, user.city))),
    hidden_for_profile: r.dishes.length - safe.length,
  };
}

// ---------------- cart ----------------
const cartInclude = { items: { include: { dish: true }, orderBy: { id: "asc" as const } } };
const getCart = (userId: string) => db.cart.findUnique({ where: { userId }, include: cartInclude });
type CartFull = NonNullable<Awaited<ReturnType<typeof getCart>>>;

async function cartView(user: User, cart: CartFull | null) {
  if (!cart || !cart.items.length || !cart.restaurantId)
    return { restaurant_id: null, restaurant_name: null, items: [], total: 0, eta_minutes: null, requires_high_value_ack: false };
  const r = await db.restaurant.findUniqueOrThrow({ where: { id: cart.restaurantId } });
  const items = cart.items.map((i) => ({ dish_id: i.dishId, name: i.dish.name, quantity: i.quantity, unit_price: i.dish.price, line_total: i.dish.price * i.quantity }));
  const total = items.reduce((s, i) => s + i.line_total, 0);
  const eta = etaMinutes(Math.max(...cart.items.map((i) => i.dish.prepMinutes)), r, user.city);
  return { restaurant_id: r.id, restaurant_name: r.name, items, total, eta_minutes: eta, requires_high_value_ack: total > HIGH_VALUE_LIMIT };
}
export async function viewCart(user: User) { return cartView(user, await getCart(user.id)); }

export async function addToCart(user: User, a: { dish_id: string; quantity: number; mode: "add" | "set"; replace_cart: boolean; avoid_allergens?: string[] }) {
  const cart = (await getCart(user.id)) ?? (await db.cart.create({ data: { userId: user.id }, include: cartInclude }));
  if (a.mode === "set" && a.quantity === 0) { // removing a line
    await db.cartItem.deleteMany({ where: { cartId: cart.id, dishId: a.dish_id } });
    if ((await db.cartItem.count({ where: { cartId: cart.id } })) === 0) await db.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
    return cartView(user, await getCart(user.id));
  }
  if (a.quantity < 1) throw new ToolError("BAD_QUANTITY", "quantity must be at least 1 (use mode 'set' with 0 to remove a dish).");
  const dish = await db.dish.findUnique({ where: { id: a.dish_id }, include: { restaurant: true } });
  if (!dish) throw new ToolError("DISH_NOT_FOUND", `No dish with id ${a.dish_id}.`);
  if (!canTakeOrders(dish.restaurant)) throw new ToolError("RESTAURANT_CLOSED", `${dish.restaurant.name} is closed and cannot take orders.`);
  const check = checkDish(rulesFor(user, a.avoid_allergens), dish); // the allergen/diet guardrail
  if (!check.ok) throw new ToolError(check.code, `${dish.name}: ${check.message}`);

  let cleared = false;
  if (cart.restaurantId && cart.restaurantId !== dish.restaurantId && cart.items.length) {
    if (!a.replace_cart) throw new ToolError("CART_HAS_OTHER_RESTAURANT", "The cart has dishes from another restaurant. Ask the user; retry with replace_cart=true only if they agree.");
    await db.cartItem.deleteMany({ where: { cartId: cart.id } });
    cleared = true;
  }
  const base = a.mode === "add" && !cleared ? (cart.items.find((i) => i.dishId === dish.id)?.quantity ?? 0) : 0;
  const quantity = base + a.quantity;
  if (quantity > MAX_QTY) throw new ToolError("QUANTITY_LIMIT", `At most ${MAX_QTY} of one dish per order.`);
  await db.cart.update({ where: { id: cart.id }, data: { restaurantId: dish.restaurantId } });
  await db.cartItem.upsert({
    where: { cartId_dishId: { cartId: cart.id, dishId: dish.id } },
    create: { cartId: cart.id, dishId: dish.id, quantity }, update: { quantity },
  });
  return cartView(user, await getCart(user.id));
}

// ---------------- preview -> place (the confirmation id lives in the database, not in the LLM) ----------------
async function validatedCart(user: User) {
  const cart = await getCart(user.id);
  if (!cart || !cart.items.length || !cart.restaurantId) throw new ToolError("EMPTY_CART", "The cart is empty.");
  const r = await db.restaurant.findUniqueOrThrow({ where: { id: cart.restaurantId } });
  if (!canTakeOrders(r)) throw new ToolError("RESTAURANT_CLOSED", `${r.name} is closed and cannot take orders.`);
  const rules = rulesFor(user);
  for (const i of cart.items) { // re-check: the profile may have changed since the dish was added
    const c = checkDish(rules, i.dish);
    if (!c.ok) throw new ToolError(c.code, `${i.dish.name}: ${c.message}`);
  }
  return { cart, restaurant: r };
}

export async function previewOrder(user: User) {
  const { cart, restaurant } = await validatedCart(user);
  const view = await cartView(user, cart);
  const p = await db.orderPreview.create({
    data: {
      userId: user.id, cartHash: cartHash(restaurant.id, cart.items), total: view.total,
      etaMinutes: view.eta_minutes ?? 0, expiresAt: new Date(Date.now() + CONFIRMATION_TTL_MS),
    },
  });
  return { ...view, confirmation_id: p.id, expires_in_seconds: CONFIRMATION_TTL_MS / 1000 };
}

export async function placeOrder(user: User, a: { confirmation_id: string; high_value_ack: boolean }) {
  const p = await db.orderPreview.findFirst({ where: { id: a.confirmation_id, userId: user.id } });
  if (!p) throw new ToolError("INVALID_CONFIRMATION", "Unknown confirmation id. Call preview_order first and show the cart to the user.");
  if (p.usedAt) throw new ToolError("CONFIRMATION_USED", "This confirmation id was already used.");
  if (p.expiresAt.getTime() < Date.now()) throw new ToolError("CONFIRMATION_EXPIRED", "The confirmation id expired. Call preview_order again.");
  const { cart, restaurant } = await validatedCart(user);
  if (cartHash(restaurant.id, cart.items) !== p.cartHash) throw new ToolError("CART_CHANGED", "The cart changed after the preview. Call preview_order again.");
  if (p.total > HIGH_VALUE_LIMIT && !a.high_value_ack)
    throw new ToolError("NEEDS_HIGH_VALUE_CONFIRMATION", `The total is Rs ${p.total} (above Rs ${HIGH_VALUE_LIMIT}). Ask the user to confirm again, then retry with high_value_ack=true.`);
  // atomic claim: only one caller can ever turn this preview into an order
  const claim = await db.orderPreview.updateMany({ where: { id: p.id, usedAt: null }, data: { usedAt: new Date() } });
  if (claim.count !== 1) throw new ToolError("CONFIRMATION_USED", "This confirmation id was already used.");
  const view = await cartView(user, cart);
  const order = await db.order.create({
    data: { userId: user.id, restaurantId: restaurant.id, items: view.items as unknown as Prisma.InputJsonValue, total: p.total, etaMinutes: p.etaMinutes },
  });
  await db.cartItem.deleteMany({ where: { cartId: cart.id } });
  await db.cart.update({ where: { id: cart.id }, data: { restaurantId: null } });
  return orderView(order, restaurant.name);
}

// ---------------- orders ----------------
export function orderView(o: Order, restaurantName: string) {
  const status = simulateStatus(o);
  const elapsed = ((Date.now() - o.placedAt.getTime()) / 60_000) * Number(process.env.SIM_SPEED ?? 20);
  return {
    order_id: o.id, status, restaurant_name: restaurantName, total: o.total, eta_minutes: o.etaMinutes,
    minutes_remaining: status === "DELIVERED" || status === "CANCELLED" ? 0 : Math.max(0, Math.ceil(o.etaMinutes - elapsed)),
    placed_at: o.placedAt.toISOString(),
    items: o.items as unknown as { dish_id: string; name: string; quantity: number; unit_price: number; line_total: number }[],
  };
}
async function ownOrder(user: User, orderId?: string) {
  const o = await db.order.findFirst({
    where: { userId: user.id, ...(orderId ? { id: orderId } : {}) }, // per-user isolation
    orderBy: { placedAt: "desc" }, include: { restaurant: true },
  });
  if (!o) throw new ToolError("ORDER_NOT_FOUND", orderId ? `No order ${orderId} for this user.` : "This user has no orders yet.");
  return o;
}
export async function trackOrder(user: User, a: { order_id?: string }) {
  const o = await ownOrder(user, a.order_id);
  return orderView(o, o.restaurant.name);
}
export async function cancelOrder(user: User, a: { order_id: string }) {
  const o = await ownOrder(user, a.order_id);
  const status = simulateStatus(o);
  if (!canCancel(status)) throw new ToolError("CANNOT_CANCEL", `Order is already ${status}; only PLACED, ACCEPTED or PREPARING orders can be cancelled.`);
  const upd = await db.order.update({ where: { id: o.id }, data: { status: "CANCELLED", cancelledAt: new Date() } });
  return orderView(upd, o.restaurant.name);
}
