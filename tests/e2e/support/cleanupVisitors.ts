import { prisma } from "@/lib/db/prisma"
// Removes the #100 e2e check-ins and takes their headcount back off the spot
async function main() {
  const logs = await prisma.visitorLog.findMany({ where: { visitorName: { endsWith: "(E2E delete me)" } }, select: { id: true, spotId: true, groupSize: true } })
  for (const l of logs) if (l.spotId) await prisma.touristSpot.update({ where: { id: l.spotId }, data: { visitCount: { decrement: l.groupSize } } })
  await prisma.visitorLog.deleteMany({ where: { id: { in: logs.map((l) => l.id) } } })
  await prisma.notification.deleteMany({ where: { message: { contains: "(E2E delete me)" } } })
  console.log(`cleaned ${logs.length}`)
  process.exit(0)
}
main()
