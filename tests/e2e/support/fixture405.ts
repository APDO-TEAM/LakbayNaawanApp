import { prisma } from "@/lib/db/prisma"
// #405 on the DEMO database: four throwaway DRAFT spots ("E2E 405 …", never public) and fares between them
// only. Running without "create" removes the spots; their routes and missing-fare rows go with them.
const NAMES = ["E2E 405 Lookout", "E2E 405 Spring", "E2E 405 Cove", "E2E 405 Ridge"]
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  const gone = await prisma.touristSpot.deleteMany({ where: { name: { in: NAMES }, status: "DRAFT" } })
  if (process.argv[2] !== "create") return console.log("removed", gone.count)
  const [a, b, c, d] = await Promise.all(NAMES.map((name, i) => prisma.touristSpot.create({
    data: { name, slug: name.toLowerCase().replace(/\s+/g, "-"), description: "Throwaway spot for the #405 e2e test.", shortDesc: "Throwaway spot for the #405 e2e test.", address: "Brgy. Poblacion, Naawan, Misamis Oriental", lat: 8.43 + i * 0.01, lng: 124.29 + i * 0.01, status: "DRAFT" },
    select: { id: true },
  })))
  await prisma.transportRoute.createMany({ data: [
    { fromSpotId: a.id, toSpotId: b.id, transportType: "MOTORCYCLE", fare: 35 },
    { fromSpotId: a.id, toSpotId: b.id, transportType: "BAJAJ", fare: 30 },
    { fromSpotId: a.id, toSpotId: b.id, transportType: "TRICYCLE", fare: 20 },
    { fromSpotId: b.id, toSpotId: a.id, transportType: "HABAL_HABAL", fare: 40 },
    { fromSpotId: c.id, toSpotId: a.id, transportType: "TRICYCLE", fare: 20, isBidirectional: false },
    { fromSpotId: d.id, toSpotId: c.id, transportType: "MOTORCYCLE", fare: 15, isActive: false },
  ] })
  await prisma.missingFareRoute.create({ data: { fromSpotId: c.id, toSpotId: a.id, distanceKm: 2.5 } })
  console.log("created")
}
main().finally(() => prisma.$disconnect())
