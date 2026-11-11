import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #166: a throwaway Manager account to deactivate and reactivate. "create", or no arg to remove.
const EMAIL = "e2e.deactivate.manager@lakbaynaawan.test"
async function cleanup() {
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (!u) return
  await prisma.auditLog.deleteMany({ where: { OR: [{ userId: u.id }, { entityId: u.id }] } })
  await prisma.notification.deleteMany({ where: { userId: u.id } })
  await prisma.user.delete({ where: { id: u.id } })
}
async function main() {
  await cleanup()
  if (process.argv[2] === "create") {
    await prisma.user.create({ data: { email: EMAIL, name: "E2E Deactivate Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eDeactPass1", 12) } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
