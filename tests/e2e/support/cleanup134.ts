import { prisma } from "@/lib/db/prisma"
// #134: the ₱7.77 test fare and the Sandys Beach Resort ↔ BEAT / Berteri "needs fare" rows the test relies on.
async function main() {
  const [beat, berteri, sandys] = await Promise.all(["beat-naawan-resort", "berteri-resort", "sandys-beach-resort"].map((slug) => prisma.touristSpot.findUnique({ where: { slug }, select: { id: true } })))
  const routes = await prisma.transportRoute.deleteMany({ where: { fare: 7.77 } })
  const others = [beat, berteri].filter((s): s is { id: string } => !!s).map((s) => s.id)
  const missing = sandys
    ? await prisma.missingFareRoute.deleteMany({ where: { OR: [{ fromSpotId: { in: others }, toSpotId: sandys.id }, { fromSpotId: sandys.id, toSpotId: { in: others } }] } })
    : { count: 0 }
  console.log("cleaned", routes.count, "test fares,", missing.count, "missing rows")
  process.exit(0)
}
main()
