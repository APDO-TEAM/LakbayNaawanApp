import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
// #282 notification dropdown: a throwaway manager with 14 notifications — 2 unread (new), 2 read today and
// 10 read on earlier days. Removed by running without "create".
const EMAIL = "e2e.notif282@lakbaynaawan.test"
async function cleanup() {
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (!u) return
  await prisma.notification.deleteMany({ where: { userId: u.id } })
  await prisma.auditLog.deleteMany({ where: { userId: u.id } })
  await prisma.session.deleteMany({ where: { userId: u.id } })
  await prisma.user.delete({ where: { id: u.id } })
}
async function main() {
  await cleanup()
  if (process.argv[2] === "create") {
    const u = await prisma.user.create({ data: { email: EMAIL, name: "E2E Notifications Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eNotif282", 12) } })
    const now = Date.now(), min = 60_000, day = 86_400_000
    const rows = [
      { title: "Visitor Check-in Recorded", message: "A group of 5 checked in at Review Test Cove.", link: "/manager/visitors", isRead: false, at: now - 2 * min },
      { title: "New Accommodation Review Received", message: "A guest left a 5-star review.", link: "/manager/accommodations/feedback", isRead: false, at: now - 10 * min },
      { title: "New Tourist Spot Review", message: "A visitor reviewed your tourist spot.", link: "/manager/feedback", isRead: true, at: now - 30 * min },
      { title: "Things to Do – Activity Approved", message: "\"Sunset Kayaking\" has been approved.", link: "/manager/activities", isRead: true, at: now - 50 * min },
      ...Array.from({ length: 10 }, (_, i) => ({ title: `Dining Review ${i + 1}`, message: `Earlier notification number ${i + 1}.`, link: "/manager/dining/feedback", isRead: true, at: now - (i + 2) * day })),
    ]
    await prisma.notification.createMany({ data: rows.map((r) => ({ userId: u.id, title: r.title, message: r.message, link: r.link, isRead: r.isRead, createdAt: new Date(r.at) })) })
    console.log("created")
  } else console.log("cleaned")
  process.exit(0)
}
main()
