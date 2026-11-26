import { prisma } from "@/lib/db/prisma"
import { createApplication } from "@/lib/services/establishment-applications.service"
// #358: two throwaway applications on the DEMO database, submitted through the same service as the public
// registration form, with every type-specific detail filled in. Prints their ids and the chosen names as
// JSON. Running without "create" removes the applications, the listings their approval made and the managers.
const SPOT = { email: "e2e.358.spot@example.com", name: "E2E 358 Registration Falls" }
const DINE = { email: "e2e.358.dining@example.com", name: "E2E 358 Registration Eatery" }
async function cleanup() {
  for (const x of [SPOT, DINE]) {
    await prisma.touristSpot.deleteMany({ where: { name: x.name } })
    await prisma.diningEstablishment.deleteMany({ where: { name: x.name } })
    await prisma.establishmentApplication.deleteMany({ where: { applicantEmail: x.email } })
    const u = await prisma.user.findUnique({ where: { email: x.email } })
    if (u) {
      await prisma.auditLog.deleteMany({ where: { userId: u.id } })
      await prisma.notification.deleteMany({ where: { userId: u.id } })
      await prisma.session.deleteMany({ where: { userId: u.id } })
      await prisma.user.delete({ where: { id: u.id } })
    }
  }
}
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await cleanup()
  if (process.argv[2] !== "create") return console.log("cleaned")
  const category = await prisma.category.findFirstOrThrow({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  const amenities = await prisma.amenity.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 2 })
  const activity = await prisma.activity.findFirstOrThrow({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  const tags = await prisma.diningTag.findMany({ where: { isActive: true }, select: { id: true, name: true }, orderBy: { name: "asc" }, take: 2 })
  const base = { description: "A throwaway registration for the #358 e2e test.", address: "Poblacion, Naawan, Misamis Oriental", barangay: "Poblacion", contactPhone: "09171234567", applicantName: "E2E 358", businessPermitKey: "e2e/358-permit.pdf", photoUrls: [] as string[] }
  const spot = await createApplication({
    ...base, establishmentType: "DESTINATION", name: SPOT.name, applicantEmail: SPOT.email,
    categoryId: category.id, amenityIds: amenities.map((a) => a.id), activityIds: [activity.id],
    adultFee: 50, childFee: 25, seniorFee: 40, openingTime: "08:00", closingTime: "17:00",
    contactEmail: "falls358@example.com", website: "https://falls358.example.com", facebookUrl: "https://facebook.com/falls358",
    googleMapsUrl: "https://maps.google.com/?q=falls358", safetyNotes: "Slippery rocks near the pool.", travelTips: "Come early in the morning.", rulesAndRegulations: "No littering.",
  })
  const dining = await createApplication({
    ...base, establishmentType: "DINING", name: DINE.name, applicantEmail: DINE.email,
    recommendedMeals: ["BREAKFAST", "LUNCH"], tagIds: tags.map((t) => t.id), priceMin: 80, priceMax: 250,
    openingTime: "06:00", closingTime: "20:00", avgWaitMinutes: 15, facebookUrl: "https://facebook.com/eatery358",
    googleMapsUrl: "https://maps.google.com/?q=eatery358", specialties: "Kinilaw and grilled squid", notes: "Cash only", menuPhotoUrls: [],
  })
  console.log(JSON.stringify({ spot: spot.id, dining: dining.id, category: category.name, amenities: amenities.map((a) => a.name), activity: activity.name, tags: tags.map((t) => t.name) }))
}
main().finally(() => prisma.$disconnect())
