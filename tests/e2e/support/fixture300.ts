import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #300 one Review QR per place: a throwaway manager with a tourist spot and an accommodation at that spot
// (DEMO database, while the test runs). Removed by running without "create".
const EMAIL = "e2e.300.manager@lakbaynaawan.test"
const TAG = "(E2E 300)"
async function cleanup() {
  await prisma.accommodation.deleteMany({ where: { name: { endsWith: TAG } } })
  await prisma.touristSpot.deleteMany({ where: { name: { endsWith: TAG } } })
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (u) {
    await prisma.notification.deleteMany({ where: { userId: u.id } })
    await prisma.auditLog.deleteMany({ where: { userId: u.id } })
    await prisma.session.deleteMany({ where: { userId: u.id } })
    await prisma.user.delete({ where: { id: u.id } })
  }
}
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await cleanup()
  if (process.argv[2] === "create") {
    const u = await prisma.user.create({ data: { email: EMAIL, name: "E2E 300 Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eReviewQr300", 12) } })
    const spot = await prisma.touristSpot.create({ data: { name: `Twin Cove ${TAG}`, slug: "twin-cove-e2e-300", description: "E2E test spot.", shortDesc: "E2E test spot.", address: "Brgy. Poblacion, Naawan", lat: 8.43, lng: 124.29, status: "PUBLISHED", managerId: u.id } })
    await prisma.accommodation.create({ data: { name: `Twin Cove Cottages ${TAG}`, slug: "twin-cove-cottages-e2e-300", description: "E2E test stay.", shortDesc: "E2E test stay.", address: "Brgy. Poblacion, Naawan", status: "PUBLISHED", accommodationType: "Inn", spotId: spot.id, managerId: u.id } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
