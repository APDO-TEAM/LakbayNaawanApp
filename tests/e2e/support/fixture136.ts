import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
import { createNotification } from "@/lib/services/notifications.service"
import { rejectApplication } from "@/lib/services/establishment-applications.service"
// Notifications for #136: a stale one (its application is gone), a review notification sent twice
// (kept once), and a throwaway manager whose application gets rejected. Run with SMTP_HOST= so no
// email is sent. "create", or no arg to remove.
const EMAIL = "e2e.notif.manager@lakbaynaawan.test"
const TAG = "(e2e 136)"
const STALE_LINK = "/admin/applications/e2e-deleted-application-136"
async function cleanup() {
  await prisma.notification.deleteMany({ where: { OR: [{ message: { contains: TAG } }, { link: STALE_LINK }] } })
  await prisma.tourismFeedback.deleteMany({ where: { message: { contains: TAG } } })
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
    // Admins' feedback is Naawan Tourism Feedback (#165), so the notification is for one of those
    const fb = await prisma.tourismFeedback.create({ data: { message: `E2E Reviewer: the boulevard lights are lovely. ${TAG}` }, select: { id: true } })
    const review = { userId: admin.id, title: "New Naawan Tourism Feedback", message: `E2E Reviewer: the boulevard lights are lovely. ${TAG}`, link: `/admin/tourism-feedback?highlight=${fb.id}#tf-${fb.id}` }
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
