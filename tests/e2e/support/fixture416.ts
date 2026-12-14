import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #416 on the DEMO database: a throwaway manager with its own throwaway DRAFT tourist spot and accommodation
// ("E2E 416 …", never public), so the Manage pages can be checked without touching real ones. (Dining has no
// draft state, so it's checked from the admin Edit page only.)
// Running without "create" removes all of it.
const EMAIL = "e2e.manage416@lakbaynaawan.test"
const NAME = "E2E 416"
async function cleanup() {
  const u = await prisma.user.findUnique({ where: { email: EMAIL }, select: { id: true } })
  await prisma.touristSpot.deleteMany({ where: { name: `${NAME} Spot`, status: "DRAFT" } })
  await prisma.accommodation.deleteMany({ where: { name: `${NAME} Stay`, status: "DRAFT" } })
  if (!u) return
  await prisma.auditLog.deleteMany({ where: { userId: u.id } })
  await prisma.notification.deleteMany({ where: { userId: u.id } })
  await prisma.session.deleteMany({ where: { userId: u.id } })
  await prisma.user.delete({ where: { id: u.id } })
}
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await cleanup()
  if (process.argv[2] !== "create") return console.log("removed")
  const u = await prisma.user.create({ data: { email: EMAIL, name: "E2E 416 Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eManage416", 12) } })
  const base = { description: "Throwaway record for the #416 e2e test.", shortDesc: "Throwaway record for the #416 e2e test.", address: "Brgy. Poblacion, Naawan, Misamis Oriental", status: "DRAFT" as const, managerId: u.id }
  await prisma.touristSpot.create({ data: { ...base, name: `${NAME} Spot`, slug: "e2e-416-spot", lat: 8.43, lng: 124.29 } })
  await prisma.accommodation.create({ data: { ...base, name: `${NAME} Stay`, slug: "e2e-416-stay" } })
  console.log("created")
}
main().finally(() => prisma.$disconnect())
