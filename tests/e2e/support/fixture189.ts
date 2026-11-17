import { prisma } from "@/lib/db/prisma"
// #189: a draft test destination with no visitor logs or feedback, used by one saved itinerary
// (between two real stops). `create` sets it up; no argument removes whatever is left.
const NAME = "Deletion Test Spot (E2E delete me)"
const PLAN = "E2E #189 plan (delete me)"
async function cleanup() {
  const plans = await prisma.itinerary.findMany({ where: { name: PLAN }, select: { id: true } })
  await prisma.itinerary.deleteMany({ where: { id: { in: plans.map((p) => p.id) } } }) // stops cascade
  const spot = await prisma.touristSpot.findFirst({ where: { name: NAME }, select: { id: true } })
  if (spot) await prisma.touristSpot.delete({ where: { id: spot.id } })
}
async function main() {
  await cleanup()
  if (process.argv[2] === "create") {
    const spot = await prisma.touristSpot.create({ data: { name: NAME, slug: "deletion-test-spot-e2e", description: "Hidden e2e test spot.", shortDesc: "Hidden e2e test spot.", address: "Brgy. Poblacion, Naawan", lat: 8.4331, lng: 124.2921, status: "DRAFT" } })
    const [beat, bolyok] = await Promise.all(["beat-naawan-resort", "bolyok-spring"].map((slug) => prisma.touristSpot.findUniqueOrThrow({ where: { slug }, select: { id: true } })))
    const snapshot = { version: 1, picks: [{ spotId: beat.id, dayNumber: 1 }, { spotId: spot.id, dayNumber: 1 }, { spotId: bolyok.id, dayNumber: 1 }],
      itinerary: { generationNotes: [], days: [{ dayNumber: 1, timeline: [beat, spot, bolyok].map((s, i) => ({ type: "STOP", stop: { spot: { id: s.id }, order: i + 1 } })) }] } }
    await prisma.itinerary.create({ data: { name: PLAN, isPublic: false, snapshot,
      stops: { create: [beat, spot, bolyok].map((s, i) => ({ spotId: s.id, dayNumber: 1, order: i + 1 })) } } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
