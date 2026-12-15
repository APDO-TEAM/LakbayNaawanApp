import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"
import { READ_OPERATIONS, retryReadOnce } from "@/lib/db/retry"
import { withFaults } from "@/lib/db/fault-injection"

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined
}

function createPrismaClient() {
  const rawConnectionString = process.env.DATABASE_URL!
  const parsedUrl = new URL(rawConnectionString)
  parsedUrl.searchParams.delete("sslmode")
  const connectionString = parsedUrl.toString()

  const adapter = new PrismaPg({
    connectionString,
    ssl: {
      rejectUnauthorized: false,
    },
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
    query: {
      $allModels: {
        $allOperations({ model, operation, args, query }) {
          const run = () => withFaults(model, operation, () => query(args))
          if (!READ_OPERATIONS.has(operation)) return run()
          return retryReadOnce(run, (err) =>
            console.warn(
              `[db] ${model}.${operation} lost its connection, retrying once:`,
              err instanceof Error ? err.message.split("\n").filter(Boolean).pop() : err
            )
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