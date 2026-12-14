import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #288 Reviews menu: a manager of all three establishment types and a manager of one (dining only).
// Hidden DRAFT listings (the dining ones Not Available, on the demo database only while the test runs),
// removed by running without "create".
const MULTI = "e2e.reviews.multi@lakbaynaawan.test"
const SINGLE = "e2e.reviews.single@lakbaynaawan.test"
export const PASSWORD = "E2eReviews288"
const TAG = "(E2E 288 delete me)"
async function cleanup() {
  await prisma.touristSpot.deleteMany({ where: { name: { endsWith: TAG } } })
  await prisma.accommodation.deleteMany({ where: { name: { endsWith: TAG } } })
  await prisma.diningEstablishment.deleteMany({ where: { name: { endsWith: TAG } } })
  for (const email of [MULTI, SINGLE]) {
    const u = await prisma.user.findUnique({ where: { email } })
    if (!u) continue
    await prisma.auditLog.deleteMany({ where: { userId: u.id } })
    await prisma.notification.deleteMany({ where: { userId: u.id } })
    await prisma.session.deleteMany({ where: { userId: u.id } })
    await prisma.user.delete({ where: { id: u.id } })
  }
}
async function main() {
  await cleanup()
  if (process.argv[2] === "create") {
    const password = await hash(PASSWORD, 12)
    const multi = await prisma.user.create({ data: { email: MULTI, name: "E2E Reviews Multi", role: "MANAGER", status: "ACTIVE", password } })
    const single = await prisma.user.create({ data: { email: SINGLE, name: "E2E Reviews Single", role: "MANAGER", status: "ACTIVE", password } })
    const base = { description: "Hidden e2e test listing.", shortDesc: "Hidden e2e test listing.", address: "Brgy. Poblacion, Naawan" }
    await prisma.touristSpot.create({ data: { ...base, name: `Review Test Cove ${TAG}`, slug: "review-test-cove-e2e-288", lat: 8.43, lng: 124.29, status: "DRAFT", managerId: multi.id } })
    await prisma.accommodation.create({ data: { ...base, name: `Review Test Inn ${TAG}`, slug: "review-test-inn-e2e-288", status: "DRAFT", managerId: multi.id } })
    await prisma.diningEstablishment.create({ data: { ...base, name: `Review Test Grill ${TAG}`, slug: "review-test-grill-e2e-288", availability: "NOT_AVAILABLE", recommendedMeals: ["LUNCH"], managerId: multi.id } })
    await prisma.diningEstablishment.create({ data: { ...base, name: `Review Test Cafe ${TAG}`, slug: "review-test-cafe-e2e-288", availability: "NOT_AVAILABLE", recommendedMeals: ["BREAKFAST"], managerId: single.id } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
