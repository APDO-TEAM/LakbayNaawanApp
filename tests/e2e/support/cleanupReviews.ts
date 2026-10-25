import { prisma } from "@/lib/db/prisma"
// Removes e2e reviews tagged "(E2E delete me)" and recomputes each place's rating the way the services do.
async function main() {
  const tag = { comment: { contains: "(E2E delete me)" } }
  const dining = await prisma.diningFeedback.findMany({ where: tag, select: { diningId: true } })
  const acc = await prisma.accommodationFeedback.findMany({ where: tag, select: { accommodationId: true } })
  await prisma.diningFeedback.deleteMany({ where: tag })
  await prisma.accommodationFeedback.deleteMany({ where: tag })
  for (const id of new Set(dining.map((d) => d.diningId))) {
    const agg = await prisma.diningFeedback.aggregate({ where: { diningId: id, isApproved: true }, _avg: { rating: true }, _count: { id: true } })
    await prisma.diningEstablishment.update({ where: { id }, data: { rating: Math.round((agg._avg.rating ?? 0) * 10) / 10, reviewCount: agg._count.id } })
  }
  for (const id of new Set(acc.map((a) => a.accommodationId))) {
    const agg = await prisma.accommodationFeedback.aggregate({ where: { accommodationId: id, isApproved: true }, _avg: { rating: true }, _count: { id: true } })
    await prisma.accommodation.update({ where: { id }, data: { rating: Math.round((agg._avg.rating ?? 0) * 10) / 10, reviewCount: agg._count.id } })
  }
  // and the review notifications they triggered
  await prisma.notification.deleteMany({ where: { message: { startsWith: "E2E Guest left a" } } })
  console.log("removed", dining.length, "dining and", acc.length, "accommodation e2e reviews")
  process.exit(0)
}
main()
