import { prisma } from "@/lib/db/prisma"
// #315 on the DEMO database: three published test events — happening now, later this month, and next month.
const TAG = "(E2E 315)"
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await prisma.activityAdvertisement.deleteMany({ where: { title: { endsWith: TAG } } })
  if (process.argv[2] === "create") {
    const any = await prisma.activityAdvertisement.findFirst({ where: { imageUrl: { not: "" } }, select: { imageUrl: true } })
    const day = 86_400_000, now = Date.now()
    const ph = new Date(now + 8 * 3600_000)
    const lastOfMonth = new Date(Date.UTC(ph.getUTCFullYear(), ph.getUTCMonth() + 1, 0, 2)) // 10:00 AM PH on the last day
    const laterThisMonth = new Date(Math.max(now + 3600_000, Math.min(lastOfMonth.getTime(), now + 2 * day)))
    const nextMonth = new Date(Date.UTC(ph.getUTCFullYear(), ph.getUTCMonth() + 1, 15, 2))
    const base = { description: "E2E test event.", imageUrl: any!.imageUrl, imageUrls: [any!.imageUrl], organizer: "E2E", venue: "Naawan Town Plaza", address: "Naawan, Misamis Oriental", lat: 8.43, lng: 124.29, startAt: new Date(now - day), endAt: new Date(now + 60 * day), isActive: true }
    await prisma.activityAdvertisement.createMany({ data: [
      { ...base, title: `Ongoing Fair ${TAG}`, category: "FESTIVAL", eventStartAt: new Date(now - day), eventEndAt: new Date(now + day) },
      { ...base, title: `Soon Concert ${TAG}`, category: "CULTURAL", eventStartAt: laterThisMonth, eventEndAt: new Date(laterThisMonth.getTime() + 3 * 3600_000) },
      { ...base, title: `Next Month Race ${TAG}`, category: "COMMUNITY", eventStartAt: nextMonth, eventEndAt: new Date(nextMonth.getTime() + 4 * 3600_000) },
    ] })
    console.log("created", nextMonth.toISOString().slice(0, 10))
  } else console.log("cleaned")
  process.exit(0)
}
main()
