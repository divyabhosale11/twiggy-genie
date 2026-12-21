import { z } from "zod";
import { db } from "@/lib/db";
import { issueToken } from "@/lib/auth";
import { isKnownCity, normalizeAllergens } from "@/lib/rules";

const Body = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string()).default([]),
  city: z.string().refine(isKnownCity, "unknown city"),
  budget: z.number().int().positive().default(500),
});

// Contract endpoint used by the organisers' automated tests: fresh user -> bearer token for /mcp.
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.flatten() }, { status: 400 });
  const { diet, allergens, city, budget } = parsed.data;
  const user = await db.user.create({
    data: { name: "eval-user", city, diet, budget, allergens: normalizeAllergens(allergens) },
  });
  return Response.json({ token: await issueToken(user.id, "eval") });
}
