import { prisma } from "@/lib/db/prisma"
// Removes the e2e Tourist Accounts (#177) and everything they made.
async function main() {
  const users = await prisma.user.findMany({ where: { email: { startsWith: "e2e.tourist" }, role: "TOURIST" }, select: { id: true } })
  const ids = users.map((u) => u.id)
  if (ids.length) {
    await prisma.itinerary.deleteMany({ where: { userId: { in: ids } } })
    await prisma.notification.deleteMany({ where: { userId: { in: ids } } })
    await prisma.savedPlace.deleteMany({ where: { userId: { in: ids } } })
    await prisma.session.deleteMany({ where: { userId: { in: ids } } })
    await prisma.user.deleteMany({ where: { id: { in: ids } } })
  }
  console.log("cleaned", ids.length, "e2e tourist accounts")
  process.exit(0)
}
main()
