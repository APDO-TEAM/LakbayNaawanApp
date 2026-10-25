import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
import { deleteImage } from "@/lib/services/storage.service"
const EMAIL = "e2e.stay.manager@lakbaynaawan.test"
async function cleanup() {
  const accs = await prisma.accommodation.findMany({ where: { name: { endsWith: "(E2E delete me)" }, manager: { email: EMAIL } }, select: { id: true, roomTypes: { select: { imageUrls: true } } } })
  for (const a of accs) for (const r of a.roomTypes) for (const u of r.imageUrls) await deleteImage(u)
  await prisma.accommodation.deleteMany({ where: { id: { in: accs.map((a) => a.id) } } })
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (u) { await prisma.auditLog.deleteMany({ where: { userId: u.id } }); await prisma.notification.deleteMany({ where: { userId: u.id } }); await prisma.user.delete({ where: { id: u.id } }) }
}
async function main() {
  await cleanup()
  if (process.argv[2] === "create") {
    const u = await prisma.user.create({ data: { email: EMAIL, name: "E2E Stay Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eStayPass1", 12) } })
    await prisma.accommodation.create({ data: { name: "Harbor Test Inn (E2E delete me)", slug: "harbor-test-inn-e2e", description: "Hidden e2e test accommodation.", shortDesc: "Hidden e2e test accommodation.", address: "Brgy. Poblacion, Naawan", barangay: "Poblacion", lat: 8.4335, lng: 124.2925, status: "DRAFT", accommodationType: "Inn", managerId: u.id,
      roomTypes: { create: [{ name: "Deluxe Twin", capacity: 2, pricePerNight: 1800 }] } } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
