import { prisma } from "@/lib/db/prisma"
// #189: after the permanent delete — the spot is gone and the saved plan keeps its other stops, renumbered.
async function main() {
  const spot = await prisma.touristSpot.findFirst({ where: { name: "Deletion Test Spot (E2E delete me)" }, select: { id: true } })
  const plan = await prisma.itinerary.findFirst({ where: { name: "E2E #189 plan (delete me)" }, select: { snapshot: true, stops: { select: { order: true, spot: { select: { slug: true } } }, orderBy: { order: "asc" } } } })
  const snap = plan?.snapshot as { picks: unknown[]; itinerary: { days: { timeline: unknown[] }[]; generationNotes: string[] } } | undefined
  console.log(JSON.stringify({ spotExists: !!spot, stops: plan?.stops.map((s) => `${s.order}:${s.spot.slug}`), picks: snap?.picks.length, timeline: snap?.itinerary.days[0].timeline.length, note: snap?.itinerary.generationNotes[0] }))
  process.exit(0)
}
main()
