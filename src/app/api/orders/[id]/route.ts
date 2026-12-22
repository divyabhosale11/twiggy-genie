import { route } from "@/lib/http";
import { execute } from "@/lib/tools";
export const GET = route((user, _req, p) => execute("track_order", user, { order_id: p.id }));
