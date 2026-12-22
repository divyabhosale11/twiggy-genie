import { route, bodyOf } from "@/lib/http";
import { execute } from "@/lib/tools";
export const GET = route((user) => execute("view_cart", user, {}));
// POST body: { dish_id, quantity?, mode?: "add" | "set", replace_cart? }
export const POST = route(async (user, req) => execute("add_to_cart", user, await bodyOf(req)));
