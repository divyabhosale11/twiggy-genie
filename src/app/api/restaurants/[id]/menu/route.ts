import { route } from "@/lib/http";
import { execute } from "@/lib/tools";
export const GET = route((user, _req, p) => execute("get_menu", user, { restaurant_id: p.id }));
