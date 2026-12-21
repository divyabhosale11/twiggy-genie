import { z } from "zod";
import { db } from "@/lib/db";
import { userFromRequest } from "@/lib/auth";
import { isKnownCity, normalizeAllergens } from "@/lib/rules";

const safe = (u: any) => ({ id: u.id, name: u.name, email: u.email, address: u.address, city: u.city, diet: u.diet, allergens: u.allergens, budget: u.budget });

export async function GET(req: Request) {
  const user = await userFromRequest(req);
  return user ? Response.json(safe(user)) : Response.json({ error: "unauthorized" }, { status: 401 });
}
export async function PATCH(req: Request) {
  const user = await userFromRequest(req);
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const p = z.object({
    name: z.string().optional(), address: z.string().optional(),
    city: z.string().refine(isKnownCity).optional(),
    diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]).optional(),
    allergens: z.array(z.string()).optional(), budget: z.number().int().positive().optional(),
  }).safeParse(await req.json().catch(() => null));
  if (!p.success) return Response.json({ error: p.error.flatten() }, { status: 400 });
  const { allergens, ...rest } = p.data;
  const u = await db.user.update({ where: { id: user.id }, data: { ...rest, ...(allergens && { allergens: normalizeAllergens(allergens) }) } });
  return Response.json(safe(u));
}
