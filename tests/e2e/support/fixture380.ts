import { prisma } from "@/lib/db/prisma"
// #380 on the DEMO database: two throwaway draft spots ("E2E 380 …") with routes needing a fare between
// them, for the bulk Save Selected Routes test; the test's own fares are ₱77.77 and ₱88.88. Running
// without "create" removes the spots (their routes and missing-fare rows go with them) and those fares.
const NAMES = ["E2E 380 Lookout", "E2E 380 Spring"]
async function cleanup() {
  await prisma.transportRoute.deleteMany({ where: { fare: { in: [77.77, 88.88] } } })
  await prisma.touristSpot.deleteMany({ where: { name: { in: NAMES } } })
}
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await cleanup()
  if (process.argv[2] !== "create") return console.log("cleaned")
  const [a, b] = await Promise.all(NAMES.map((name, i) => prisma.touristSpot.create({
    data: { name, slug: name.toLowerCase().replace(/\s+/g, "-"), description: "Throwaway spot for the #380 e2e test.", shortDesc: "Throwaway spot for the #380 e2e test.", address: "Brgy. Poblacion, Naawan, Misamis Oriental", lat: 8.43 + i * 0.01, lng: 124.29 + i * 0.01, status: "DRAFT" },
    select: { id: true },
  })))
  await prisma.missingFareRoute.createMany({ data: [
    { fromSpotId: a.id, toSpotId: b.id, distanceKm: 1.5, transportType: "MOTORCYCLE" },
    { fromSpotId: b.id, toSpotId: a.id, distanceKm: 1.5, transportType: null },
  ] })
  console.log("created")
}
main().finally(() => prisma.$disconnect())
