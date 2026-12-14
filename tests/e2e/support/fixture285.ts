import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #285 Archive / Restore / Delete on the DEMO database: three throwaway managers —
//  multi:  two accommodations (deleting one keeps the account)
//  single: one accommodation (deleting it deletes the account and ends its session)
//  spot:   one published tourist spot (archive hides it, restore publishes it)
// Everything is tagged "(E2E 285)" and removed by running without "create".
const TAG = "(E2E 285)"
const EMAILS = ["e2e.285.multi@lakbaynaawan.test", "e2e.285.single@lakbaynaawan.test", "e2e.285.spot@lakbaynaawan.test"]
async function cleanup() {
  await prisma.accommodation.deleteMany({ where: { name: { endsWith: TAG } } })
  await prisma.touristSpot.deleteMany({ where: { name: { endsWith: TAG } } })
  for (const email of EMAILS) {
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
    const password = await hash("E2eArchive285", 12)
    const [multi, single, spotMgr] = await Promise.all(EMAILS.map((email, i) => prisma.user.create({ data: { email, name: ["E2E 285 Multi", "E2E 285 Single", "E2E 285 Spot"][i], role: "MANAGER", status: "ACTIVE", password } })))
    const base = { description: "E2E test listing.", shortDesc: "E2E test listing.", address: "Brgy. Poblacion, Naawan", barangay: "Poblacion", status: "PUBLISHED" as const, accommodationType: "Inn" as const }
    await prisma.accommodation.create({ data: { ...base, name: `Harbor Delete Inn ${TAG}`, slug: "harbor-delete-inn-e2e-285", lat: 8.4335, lng: 124.2925, managerId: multi.id } })
    await prisma.accommodation.create({ data: { ...base, name: `Harbor Keep Inn ${TAG}`, slug: "harbor-keep-inn-e2e-285", lat: 8.4336, lng: 124.2926, managerId: multi.id } })
    await prisma.accommodation.create({ data: { ...base, name: `Lone Stay Inn ${TAG}`, slug: "lone-stay-inn-e2e-285", lat: 8.4337, lng: 124.2927, managerId: single.id } })
    await prisma.touristSpot.create({ data: { name: `Archive Test Cove ${TAG}`, slug: "archive-test-cove-e2e-285", description: "E2E test spot.", shortDesc: "E2E test spot.", address: "Brgy. Poblacion, Naawan", lat: 8.43, lng: 124.29, status: "PUBLISHED", managerId: spotMgr.id } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
