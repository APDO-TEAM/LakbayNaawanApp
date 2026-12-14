import { prisma } from "@/lib/db/prisma"
// A throwaway restaurant at BEAT Naawan Resort, so its one Review QR offers
// Tourist Spot, Accommodation and Dining (#99). Run with "create", or no arg to remove.
const SLUG = "beach-grill-e2e"
async function main() {
  await prisma.diningEstablishment.deleteMany({ where: { slug: SLUG } })
  if (process.argv[2] === "create") {
    const beat = await prisma.touristSpot.findUniqueOrThrow({ where: { slug: "beat-naawan-resort" }, select: { id: true } })
    await prisma.diningEstablishment.create({ data: { name: "Beach Grill (E2E delete me)", slug: SLUG, description: "Throwaway e2e restaurant at BEAT.", shortDesc: "Throwaway e2e restaurant.", address: "Brgy. Maputi, Naawan", barangay: "Maputi", recommendedMeals: ["LUNCH"], priceMin: 100, priceMax: 300, placeSpotId: beat.id } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
