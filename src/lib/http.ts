import type { User } from "@prisma/client";
import { userFromRequest } from "./auth";
import { ToolError } from "./commerce";

type Ctx = { params: Promise<Record<string, string>> };
// Wraps a REST handler: bearer auth in, JSON (or a clean error) out.
export function route(fn: (user: User, req: Request, params: Record<string, string>) => Promise<unknown>) {
  return async (req: Request, ctx: Ctx) => {
    const user = await userFromRequest(req);
    if (!user) return Response.json({ error: "UNAUTHORIZED", message: "Send 'Authorization: Bearer <token>'." }, { status: 401 });
    try {
      return Response.json(await fn(user, req, await ctx.params));
    } catch (e) {
      if (e instanceof ToolError) return Response.json({ error: e.code, message: e.message }, { status: e.status });
      console.error(e);
      return Response.json({ error: "INTERNAL" }, { status: 500 });
    }
  };
}
export const bodyOf = (req: Request) => req.json().catch(() => ({}));
