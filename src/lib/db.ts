// Prisma over Neon's WebSocket driver: talks to the database on port 443 (HTTPS), not 5432,
// so it works on networks that block Postgres' default port, and on Vercel serverless.
import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";

if (typeof WebSocket !== "undefined") neonConfig.webSocketConstructor = WebSocket;

function make() {
  const url = new URL(process.env.DATABASE_URL!);
  for (const p of ["pgbouncer", "connect_timeout", "channel_binding"]) url.searchParams.delete(p); // Prisma-only params
  return new PrismaClient({ adapter: new PrismaNeon({ connectionString: url.toString() }) });
}
const g = globalThis as unknown as { prisma?: PrismaClient };
export const db = g.prisma ?? make();
if (process.env.NODE_ENV !== "production") g.prisma = db;
