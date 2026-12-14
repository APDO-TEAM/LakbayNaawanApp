import { prisma } from "@/lib/db/prisma"
// #330/#331 on the DEMO database: one published test event (with an image) to schedule as a same-day event.
const TITLE = "Sunset Lantern Walk (E2E 330)"
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await prisma.activityAdvertisement.deleteMany({ where: { title: TITLE } })
  if (process.argv[2] === "create") {
    const any = await prisma.activityAdvertisement.findFirst({ where: { imageUrl: { not: "" } }, select: { imageUrl: true } })
    const now = Date.now(), day = 86_400_000
    await prisma.activityAdvertisement.create({ data: {
      title: TITLE, description: "E2E test event.", imageUrl: any!.imageUrl, imageUrls: [any!.imageUrl], category: "FESTIVAL",
      organizer: "E2E", venue: "Naawan Town Plaza", address: "Naawan, Misamis Oriental", lat: 8.43, lng: 124.29,
      eventStartAt: new Date(now + 5 * day), eventEndAt: new Date(now + 6 * day), startAt: new Date(now - day), endAt: new Date(now + 30 * day), isActive: true,
    } })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
