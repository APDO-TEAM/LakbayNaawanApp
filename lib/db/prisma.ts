import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import { READ_OPERATIONS, retryReadOnce } from "@/lib/db/retry"
import { withFaults } from "@/lib/db/fault-injection"

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined
}

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL!
  // Serverless: every Vercel instance gets its own pool, so keep each one
  // small and drop idle connections quickly. With pg's defaults (10 per pool,
  // kept open while idle) a traffic spike that scales out to ~20 instances
  // exhausts Supabase's pooler (EMAXCONN, 200 clients) for everyone.
  //
  // A connection the network dropped silently used to leave queries waiting for
  // minutes (a 15-minute login, #150). Keep-alive stops idle drops; the query
  // timeout fails a query on a dead connection, and the pool then discards that
  // connection so the next request gets a fresh one.
  const adapter = new PrismaPg({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 3),
    idleTimeoutMillis: 5_000,
    connectionTimeoutMillis: 10_000,
    keepAlive: true,
    keepAliveInitialDelayMillis: 10_000,
    query_timeout: Number(process.env.DATABASE_QUERY_TIMEOUT_MS ?? 30_000),
  })
  return new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "error", "warn"]
        : ["error"],
  }).$extends({
    // A read on a connection that dropped is tried once more on a fresh one (#152)
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          const run = () => withFaults(model, operation, () => query(args))
          if (!READ_OPERATIONS.has(operation)) return run()
          return retryReadOnce(run, (err) =>
            console.warn(`[db] ${model}.${operation} lost its connection, retrying once:`, err instanceof Error ? err.message.split("\n").filter(Boolean).pop() : err)
          )
        },
      },
    },
  })
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient()

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma
}
