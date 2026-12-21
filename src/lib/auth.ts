import crypto from "node:crypto";
import { db } from "./db";

export const newToken = () => "twg_" + crypto.randomBytes(24).toString("hex");
export const hashToken = (t: string) => crypto.createHash("sha256").update(t).digest("hex");

export function hashPassword(pw: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  return `${salt}:${crypto.scryptSync(pw, salt, 64).toString("hex")}`;
}
export function verifyPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const a = Buffer.from(hash, "hex"), b = crypto.scryptSync(pw, salt, 64);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
export async function issueToken(userId: string, label = "") {
  const token = newToken();
  await db.apiToken.create({ data: { userId, label, tokenHash: hashToken(token) } });
  return token; // shown once; only the hash is stored
}
// Same bearer token works for the REST API, the Genie web app and the MCP endpoint.
export async function userFromRequest(req: Request) {
  const m = /^Bearer (.+)$/i.exec(req.headers.get("authorization") ?? "");
  if (!m) return null;
  const row = await db.apiToken.findUnique({ where: { tokenHash: hashToken(m[1]) }, include: { user: true } });
  return row?.user ?? null;
}
