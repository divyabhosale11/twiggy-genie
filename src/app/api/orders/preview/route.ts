import { route } from "@/lib/http";
import { execute } from "@/lib/tools";
export const POST = route((user) => execute("preview_order", user, {}));
