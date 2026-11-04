import { prisma } from "@/lib/db/prisma"
// #152 on the real database. Run with DATABASE_QUERY_TIMEOUT_MS=1 so every query times out:
// a read must log "retrying once" (Prisma's real error is recognised), a write must not.
async function main() {
  const warn = console.warn
  const retries: string[] = []
  console.warn = (...a: unknown[]) => { retries.push(String(a[0])); warn(...a) }
  let readErr = "", writeErr = ""
  try { await prisma.touristSpot.count() } catch (e) { readErr = e instanceof Error ? e.message.split("\n").filter(Boolean).pop()! : String(e) }
  const readRetries = retries.length
  try { await prisma.auditLog.deleteMany({ where: { id: "check152-does-not-exist" } }) } catch (e) { writeErr = e instanceof Error ? e.message.split("\n").filter(Boolean).pop()! : String(e) }
  console.log(`read: retried ${readRetries}x, then: ${readErr || "succeeded"}`)
  console.log(`write: retried ${retries.length - readRetries}x, then: ${writeErr || "succeeded"}`)
  const ok = readRetries === 1 && retries.length === 1
  console.log(ok ? "PASS" : "FAIL")
  process.exit(ok ? 0 : 1)
}
main()
