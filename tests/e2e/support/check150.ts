import { prisma } from "@/lib/db/prisma"
// #150: a query that doesn't answer fails at the query timeout instead of hanging,
// and the next query works on a fresh connection. Run with DATABASE_QUERY_TIMEOUT_MS=3000.
async function main() {
  const limit = Number(process.env.DATABASE_QUERY_TIMEOUT_MS ?? 30_000)
  let t = Date.now()
  let error = ""
  try {
    await prisma.$queryRawUnsafe(`select pg_sleep(${(limit * 2) / 1000})`)
  } catch (e) {
    error = e instanceof Error ? e.message.split("\n").filter(Boolean).pop() ?? e.message : String(e)
  }
  const failedAfter = Date.now() - t
  console.log(`slow query: failed after ${failedAfter} ms (limit ${limit} ms) — ${error || "NO ERROR"}`)
  t = Date.now()
  const spots = await prisma.touristSpot.count()
  console.log(`next query: ${spots} tourist spots in ${Date.now() - t} ms`)
  const ok = !!error && failedAfter < limit + 2_000 && spots > 0
  console.log(ok ? "PASS" : "FAIL")
  process.exit(ok ? 0 : 1)
}
main()
