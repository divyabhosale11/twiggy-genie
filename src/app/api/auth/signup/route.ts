import { z } from "zod";
import { db } from "@/lib/db";
import { hashPassword, issueToken } from "@/lib/auth";
import { isKnownCity, normalizeAllergens } from "@/lib/rules";

const Body = z.object({
  email: z.string().email(), password: z.string().min(8), name: z.string().min(1),
  city: z.string().refine(isKnownCity, "unknown city"), address: z.string().default(""),
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]).default("veg"),
  allergens: z.array(z.string()).default([]), budget: z.number().int().positive().default(500),
});

export async function POST(req: Request) {
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: p.error.flatten() }, { status: 400 });
  const { password, allergens, email, ...rest } = p.data;
  if (await db.user.findUnique({ where: { email } })) return Response.json({ error: "email already registered" }, { status: 409 });
  const user = await db.user.create({ data: { ...rest, email, allergens: normalizeAllergens(allergens), passwordHash: hashPassword(password) } });
  return Response.json({ token: await issueToken(user.id, "web") }, { status: 201 });
}
