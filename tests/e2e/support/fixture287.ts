import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #287 QR Codes page: a throwaway manager temporarily handles one published sample tourist spot, accommodation
// and dining establishment on the DEMO database. The original managers are kept in the throwaway account's bio
// and put back by running without "create".
const EMAIL = "e2e.qr.manager@lakbaynaawan.test"
const SPOT = "mat-i-farm-trail-orchard-sample", STAY = "baybay-homestay-sample", DINING = "linangkayan-lutong-bahay-sample"
async function cleanup() {
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (!u) return
  const was = JSON.parse(u.bio || "{}") as { spot?: string | null; stay?: string | null; dining?: string | null }
  await prisma.touristSpot.updateMany({ where: { slug: SPOT, managerId: u.id }, data: { managerId: was.spot ?? null } })
  await prisma.accommodation.updateMany({ where: { slug: STAY, managerId: u.id }, data: { managerId: was.stay ?? null } })
  await prisma.diningEstablishment.updateMany({ where: { slug: DINING, managerId: u.id }, data: { managerId: was.dining ?? null } })
  await prisma.auditLog.deleteMany({ where: { userId: u.id } })
  await prisma.notification.deleteMany({ where: { userId: u.id } })
  await prisma.session.deleteMany({ where: { userId: u.id } })
  await prisma.user.delete({ where: { id: u.id } })
}
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await cleanup()
  if (process.argv[2] === "create") {
    const [spot, stay, dining] = await Promise.all([
      prisma.touristSpot.findUniqueOrThrow({ where: { slug: SPOT }, select: { managerId: true } }),
      prisma.accommodation.findUniqueOrThrow({ where: { slug: STAY }, select: { managerId: true } }),
      prisma.diningEstablishment.findUniqueOrThrow({ where: { slug: DINING }, select: { managerId: true } }),
    ])
    const u = await prisma.user.create({ data: { email: EMAIL, name: "E2E QR Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eQrCodes287", 12),
      bio: JSON.stringify({ spot: spot.managerId, stay: stay.managerId, dining: dining.managerId }) } })
    await prisma.touristSpot.update({ where: { slug: SPOT }, data: { managerId: u.id } })
    await prisma.accommodation.update({ where: { slug: STAY }, data: { managerId: u.id } })
    await prisma.diningEstablishment.update({ where: { slug: DINING }, data: { managerId: u.id } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
