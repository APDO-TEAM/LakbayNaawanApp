import { prisma } from "@/lib/db/prisma"
// #332/#333 on the DEMO database: three hidden test spots with no fare routes yet. "cleanup" removes them and their routes.
const TAG = "(E2E 332)"
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  const spots = await prisma.touristSpot.findMany({ where: { name: { endsWith: TAG } }, select: { id: true } })
  const ids = spots.map((s) => s.id)
  await prisma.transportRoute.deleteMany({ where: { OR: [{ fromSpotId: { in: ids } }, { toSpotId: { in: ids } }] } })
  await prisma.touristSpot.deleteMany({ where: { id: { in: ids } } })
  if (process.argv[2] === "create") {
    for (const [i, n] of ["Alpha Cove", "Bravo Falls", "Charlie Peak"].entries())
      await prisma.touristSpot.create({ data: { name: `${n} ${TAG}`, slug: `${n.toLowerCase().replace(/ /g, "-")}-e2e-332`, description: "E2E.", shortDesc: "E2E.", address: "Brgy. Poblacion, Naawan", lat: 8.43 + i * 0.01, lng: 124.29 + i * 0.01, status: "DRAFT" } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
