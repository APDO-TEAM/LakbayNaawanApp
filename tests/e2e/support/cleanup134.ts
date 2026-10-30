import { prisma } from "@/lib/db/prisma"
// #134: the ₱7.77 test fare and the BEAT ↔ Joehanz "needs fare" rows the test relies on.
async function main() {
  const [beat, joehanz] = await Promise.all(["beat-naawan-resort", "joehanz-swimming-pool"].map((slug) => prisma.touristSpot.findUnique({ where: { slug }, select: { id: true } })))
  const routes = await prisma.transportRoute.deleteMany({ where: { fare: 7.77 } })
  const missing = beat && joehanz
    ? await prisma.missingFareRoute.deleteMany({ where: { OR: [{ fromSpotId: beat.id, toSpotId: joehanz.id }, { fromSpotId: joehanz.id, toSpotId: beat.id }] } })
    : { count: 0 }
  console.log("cleaned", routes.count, "test fares,", missing.count, "missing rows")
  process.exit(0)
}
main()
