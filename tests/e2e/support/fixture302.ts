import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #302 on the DEMO database: a tourist spot of manager A and an accommodation at that spot wrongly linked to
// manager B (the production case). Removed by running without "create".
const A = "e2e.302.spot@lakbaynaawan.test", B = "e2e.302.other@lakbaynaawan.test", TAG = "(E2E 302)"
async function cleanup() {
  await prisma.accommodation.deleteMany({ where: { name: { endsWith: TAG } } })
  await prisma.touristSpot.deleteMany({ where: { name: { endsWith: TAG } } })
  for (const email of [A, B]) {
    const u = await prisma.user.findUnique({ where: { email } })
    if (!u) continue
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
    const password = await hash("E2eAssign302", 12)
    const a = await prisma.user.create({ data: { email: A, name: "Arnel Test 302", role: "MANAGER", status: "ACTIVE", password } })
    const b = await prisma.user.create({ data: { email: B, name: "Leah Test 302", role: "MANAGER", status: "ACTIVE", password } })
    const spot = await prisma.touristSpot.create({ data: { name: `Concepcion Cove ${TAG}`, slug: "concepcion-cove-e2e-302", description: "E2E.", shortDesc: "E2E.", address: "Brgy. Poblacion, Naawan", lat: 8.43, lng: 124.29, status: "DRAFT", managerId: a.id } })
    await prisma.touristSpot.create({ data: { name: `Green Village ${TAG}`, slug: "green-village-e2e-302", description: "E2E.", shortDesc: "E2E.", address: "Brgy. Poblacion, Naawan", lat: 8.44, lng: 124.3, status: "DRAFT", managerId: b.id } })
    await prisma.accommodation.create({ data: { name: `Concepcion Cove Rooms ${TAG}`, slug: "concepcion-cove-rooms-e2e-302", description: "E2E.", shortDesc: "E2E.", address: "Brgy. Poblacion, Naawan", status: "DRAFT", accommodationType: "Resort", spotId: spot.id, managerId: b.id } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
