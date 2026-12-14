import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
import { deleteImage } from "@/lib/services/storage.service"
const EMAIL = "e2e.spot.manager@lakbaynaawan.test"
async function cleanup() {
  const spots = await prisma.touristSpot.findMany({ where: { name: { endsWith: "(E2E delete me)" }, manager: { email: EMAIL } }, select: { id: true } })
  const offers = await prisma.activityOffering.findMany({ where: { spotId: { in: spots.map((s) => s.id) } }, select: { photoUrl: true } })
  for (const o of offers) if (o.photoUrl) await deleteImage(o.photoUrl)
  await prisma.touristSpot.deleteMany({ where: { id: { in: spots.map((s) => s.id) } } })
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (u) { await prisma.auditLog.deleteMany({ where: { userId: u.id } }); await prisma.notification.deleteMany({ where: { userId: u.id } }); await prisma.user.delete({ where: { id: u.id } }) }
}
async function main() {
  await cleanup()
  if (process.argv[2] === "create") {
    const u = await prisma.user.create({ data: { email: EMAIL, name: "E2E Spot Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eSpotPass1", 12) } })
    await prisma.touristSpot.create({ data: { name: "Test Cove (E2E delete me)", slug: "test-cove-e2e", description: "Hidden e2e test spot.", shortDesc: "Hidden e2e test spot.", address: "Brgy. Poblacion, Naawan", lat: 8.43, lng: 124.29, status: "DRAFT", managerId: u.id } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
