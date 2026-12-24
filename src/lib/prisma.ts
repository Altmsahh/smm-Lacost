import { Prisma, PrismaClient } from "@prisma/client";

// Serialize Prisma Decimal values as JSON numbers so frontend .toFixed() calls keep working seamlessly
// while PostgreSQL stores exact NUMERIC(14, 4) fixed-point precision.
(Prisma.Decimal.prototype as unknown as { toJSON: () => number }).toJSON =
  function (this: Prisma.Decimal) {
    return this.toNumber();
  };

// Prevent Windows-specific query engine DLL from breaking Linux/Vercel deployments
if (process.env.PRISMA_QUERY_ENGINE_LIBRARY && process.platform !== "win32") {
  delete process.env.PRISMA_QUERY_ENGINE_LIBRARY;
}

const FALLBACK_TEST_DATABASE_URL =
  "postgresql://postgres:postgres@localhost:5432/smm_lacost_test";

function normalizeDbUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  let val = raw.trim();
  if (!val) return undefined;
  val = val.replace(/^(?:DATABASE_URL|DIRECT_URL)\s*=\s*/i, "").trim();
  val = val.replace(/^psql\s+/i, "").trim();
  val = val.replace(/^["']+/, "").replace(/["']+$/, "").trim();
  if (!val) return undefined;
  return val;
}

const normalizedEnvDbUrl = normalizeDbUrl(process.env.DATABASE_URL);
const normalizedDirectUrl = normalizeDbUrl(process.env.DIRECT_URL);

if (normalizedEnvDbUrl && /^postgres(?:ql)?:\/\//i.test(normalizedEnvDbUrl)) {
  process.env.DATABASE_URL = normalizedEnvDbUrl;
}
if (normalizedDirectUrl && /^postgres(?:ql)?:\/\//i.test(normalizedDirectUrl)) {
  process.env.DIRECT_URL = normalizedDirectUrl;
}

const activeDbUrl = normalizedEnvDbUrl ?? FALLBACK_TEST_DATABASE_URL;

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: activeDbUrl,
    log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;

