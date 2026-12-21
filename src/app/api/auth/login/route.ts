import { z } from "zod";
import { db } from "@/lib/db";
import { issueToken, verifyPassword } from "@/lib/auth";

export async function POST(req: Request) {
  const p = z.object({ email: z.string().email(), password: z.string() }).safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: "email and password required" }, { status: 400 });
  const user = await db.user.findUnique({ where: { email: p.data.email } });
  if (!user?.passwordHash || !verifyPassword(p.data.password, user.passwordHash))
    return Response.json({ error: "invalid credentials" }, { status: 401 });
  return Response.json({ token: await issueToken(user.id, "web") });
}
