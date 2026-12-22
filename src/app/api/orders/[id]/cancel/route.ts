import { route } from "@/lib/http";
import { execute } from "@/lib/tools";
export const POST = route((user, _req, p) => execute("cancel_order", user, { order_id: p.id }));
