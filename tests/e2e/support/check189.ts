import { prisma } from "@/lib/db/prisma"
// #189: after the permanent delete — the spot is gone and the saved plan keeps its other stops, renumbered.
async function main() {
  const spot = await prisma.touristSpot.findFirst({ where: { name: "Deletion Test Spot (E2E delete me)" }, select: { id: true } })
  const plan = await prisma.itinerary.findFirst({ where: { name: "E2E #189 plan (delete me)" }, select: { snapshot: true, stops: { select: { order: true, spot: { select: { slug: true } } }, orderBy: { order: "asc" } } } })
  const snap = plan?.snapshot as { picks: unknown[]; itinerary: { days: { timeline: unknown[] }[]; generationNotes: string[] } } | undefined
  const logs = await prisma.visitorLog.findMany({ where: { visitorName: "E2E #220 visitor" }, select: { spotId: true, notes: true, groupSize: true } })
  const reviews = await prisma.feedback.count({ where: { comment: "E2E #220 review" } })
  const audit = await prisma.auditLog.findFirst({ where: { entity: "TouristSpot", action: "DELETE" }, orderBy: { createdAt: "desc" }, select: { newValues: true } })
  console.log(JSON.stringify({ visitorLogs: logs.map((l) => `${l.spotId ? "linked" : "unlinked"}:${l.groupSize}:${l.notes}`), reviews, lastAudit: audit?.newValues }))
  console.log(JSON.stringify({ spotExists: !!spot, stops: plan?.stops.map((s) => `${s.order}:${s.spot.slug}`), picks: snap?.picks.length, timeline: snap?.itinerary.days[0].timeline.length, note: snap?.itinerary.generationNotes[0] }))
  process.exit(0)
}
main()
