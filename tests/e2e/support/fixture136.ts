import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
import { createNotification } from "@/lib/services/notifications.service"
import { rejectApplication } from "@/lib/services/establishment-applications.service"
import { highlightQuery } from "@/lib/utils/notification-links"
// Notifications for #136: a stale one (its application is gone), a review notification sent twice
// (kept once), and a throwaway manager whose application gets rejected. Run with SMTP_HOST= so no
// email is sent. "create", or no arg to remove.
const EMAIL = "e2e.notif.manager@lakbaynaawan.test"
const TAG = "(e2e 136)"
const STALE_LINK = "/admin/applications/e2e-deleted-application-136"
async function cleanup() {
  await prisma.notification.deleteMany({ where: { OR: [{ message: { contains: TAG } }, { link: STALE_LINK }] } })
  await prisma.establishmentApplication.deleteMany({ where: { applicantEmail: EMAIL } })
  const u = await prisma.user.findUnique({ where: { email: EMAIL } })
  if (u) {
    await prisma.notification.deleteMany({ where: { userId: u.id } })
    await prisma.user.delete({ where: { id: u.id } })
  }
}
async function main() {
  await cleanup()
  if (process.argv[2] === "create") {
    const admin = await prisma.user.findFirstOrThrow({ where: { email: "admin@lakbaynaawan.ph" }, select: { id: true } })
    await createNotification({ userId: admin.id, title: "New Accommodation Application", message: `E2E Stale Stay — submitted for admin review ${TAG}`, link: STALE_LINK })
    const fb = await prisma.feedback.findFirstOrThrow({ where: { spot: { slug: "beat-naawan-resort" } }, orderBy: { createdAt: "desc" }, select: { id: true } })
    const review = { userId: admin.id, title: "New Feedback Received", message: `E2E Reviewer left a 5-star review for BEAT Naawan Resort. Pending approval. ${TAG}`, link: `/admin/feedback${highlightQuery(fb.id)}` }
    await createNotification(review)
    await createNotification(review) // same event again → not stored twice

    await prisma.user.create({ data: { email: EMAIL, name: "E2E Notif Manager", role: "MANAGER", status: "ACTIVE", password: await hash("E2eNotifPass1", 12) } })
    const app = await prisma.establishmentApplication.create({ data: { applicantName: "E2E Notif Manager", applicantEmail: EMAIL, establishmentType: "DINING", name: `Harbor Test Cafe ${TAG}`, address: "Brgy. Poblacion, Naawan", description: "Test application.", businessPermitKey: "permits/e2e-136.pdf" } })
    await rejectApplication(app.id, admin.id, "The business permit photo is unreadable.")
    console.log("fixtures created", fb.id)
  } else console.log("cleaned")
  process.exit(0)
}
main()
