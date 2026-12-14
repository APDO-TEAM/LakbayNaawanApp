import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
const EMAIL = "e2e.multi.manager@lakbaynaawan.test"
const TAG = "(E2E delete me)"
async function cleanup() {
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  await prisma.accommodation.deleteMany({ where: { name: { endsWith: TAG }, manager: { email: EMAIL } } })
  await prisma.diningEstablishment.deleteMany({ where: { name: { endsWith: TAG }, manager: { email: EMAIL } } })
  await prisma.establishmentApplication.deleteMany({ where: { applicantEmail: EMAIL } })
  if (u) {
    await prisma.auditLog.deleteMany({ where: { userId: u.id } })
    await prisma.notification.deleteMany({ where: { userId: u.id } })
    await prisma.user.delete({ where: { id: u.id } })
  }
}
async function main() {
  await cleanup()
  if (process.argv[2] === "create") {
    const u = await prisma.user.create({ data: { email: EMAIL, name: "E2E Multi Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eMultiPass1", 12) } })
    const acc = await prisma.accommodation.create({ data: { name: `Seaside Test Inn ${TAG}`, slug: "seaside-test-inn-e2e", description: "Test listing.", shortDesc: "Hidden test listing used by the e2e suite.", address: "Brgy. Poblacion, Naawan", barangay: "Poblacion", lat: 8.4327, lng: 124.2905, contactPhone: "0917 555 0143", facebookUrl: "https://facebook.com/seaside-test-inn-e2e", status: "DRAFT", managerId: u.id } })
    const base = { applicantName: "E2E Multi Manager", applicantEmail: EMAIL, address: "Brgy. Poblacion, Naawan", description: "Test application." }
    await prisma.establishmentApplication.create({ data: { ...base, establishmentType: "ACCOMMODATION", name: `Seaside Test Inn ${TAG}`, businessPermitKey: "permits/e2e-verified-permit.pdf", status: "APPROVED", reviewedAt: new Date(), createdEntityId: acc.id } })
    await prisma.establishmentApplication.create({ data: { ...base, establishmentType: "DINING", name: `Second Permit Cafe ${TAG}`, businessPermitKey: "permits/e2e-verified-permit-2.pdf", status: "APPROVED", reviewedAt: new Date(Date.now() - 864e5) } })
    await prisma.establishmentApplication.create({ data: { ...base, establishmentType: "DESTINATION", name: `Hilltop Test Spot ${TAG}`, businessPermitKey: "permits/e2e-other.pdf", status: "REJECTED", rejectionReason: "Business permit is expired — please upload a valid one.", reviewedAt: new Date() } })
    console.log("fixtures created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
