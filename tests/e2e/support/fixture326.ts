import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #326 on the DEMO database: a new manager account as the system creates it — a temporary password and
// "must change password" — with one hidden tourist spot. "cleanup" removes it.
const EMAIL = "e2e.326.manager@lakbaynaawan.test"
async function cleanup() {
  await prisma.touristSpot.deleteMany({ where: { name: { endsWith: "(E2E 326)" } } })
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (u) {
    await prisma.notification.deleteMany({ where: { userId: u.id } })
    await prisma.auditLog.updateMany({ where: { userId: u.id }, data: { userId: null } })
    await prisma.session.deleteMany({ where: { userId: u.id } })
    await prisma.user.delete({ where: { id: u.id } })
  }
}
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await cleanup()
  if (process.argv[2] === "create") {
    const u = await prisma.user.create({ data: { email: EMAIL, name: "E2E 326 Manager", role: "MANAGER", status: "ACTIVE", password: await hash("Temp-326-abcd", 12), mustChangePassword: true } })
    await prisma.touristSpot.create({ data: { name: "First Login Cove (E2E 326)", slug: "first-login-cove-e2e-326", description: "E2E.", shortDesc: "E2E.", address: "Brgy. Poblacion, Naawan", lat: 8.43, lng: 124.29, status: "DRAFT", managerId: u.id } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
