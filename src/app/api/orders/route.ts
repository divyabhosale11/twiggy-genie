import { route, bodyOf } from "@/lib/http";
import { execute } from "@/lib/tools";
// POST body: { confirmation_id, high_value_ack? }
export const POST = route(async (user, req) => execute("place_order", user, await bodyOf(req)));
