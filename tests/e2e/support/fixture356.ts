import { prisma } from "@/lib/db/prisma"
// #356: a throwaway Dining application on the DEMO database for the credentials e2e. Its applicant email
// is on example.com (a reserved domain), and the test's mail goes to a local SMTP sink, never out.
// Running without "create" removes the application, the listing its approval made and the manager.
const EMAIL = "e2e.356.manager@example.com"
const NAME = "E2E 356 Credentials Carinderia"
async function cleanup() {
  const apps = await prisma.establishmentApplication.findMany({ where: { applicantEmail: EMAIL } })
  for (const a of apps) if (a.createdEntityId) await prisma.diningEstablishment.deleteMany({ where: { id: a.createdEntityId } })
  await prisma.diningEstablishment.deleteMany({ where: { name: NAME } })
  await prisma.establishmentApplication.deleteMany({ where: { applicantEmail: EMAIL } })
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (u) {
    await prisma.auditLog.deleteMany({ where: { userId: u.id } })
    await prisma.notification.deleteMany({ where: { userId: u.id } })
    await prisma.session.deleteMany({ where: { userId: u.id } })
    await prisma.user.delete({ where: { id: u.id } })
  }
}
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await cleanup()
  if (process.argv[2] !== "create") return console.log("cleaned")
  const a = await prisma.establishmentApplication.create({
    data: {
      establishmentType: "DINING", name: NAME, description: "A throwaway application for the #356 e2e test.",
      address: "Poblacion, Naawan, Misamis Oriental", barangay: "Poblacion",
      applicantName: "Lyn E2E", applicantEmail: EMAIL, businessPermitKey: "e2e/356-permit.pdf", status: "UNDER_REVIEW",
    },
  })
  console.log(a.id)
}
main().finally(() => prisma.$disconnect())
