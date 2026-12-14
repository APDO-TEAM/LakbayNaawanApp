import { prisma } from "@/lib/db/prisma"
import { notifyAdminsAndManager, notifyManagers } from "@/lib/services/notifications.service"

/**
 * Things to Do (#246). A tourist spot's manager adds activities (their own name, photos, description,
 * access info, best time, visitor tips); each waits for the Tourism Office (Admin) to approve or reject
 * it, and an edit sends an approved one back for review. Only approved, not deleted activities of
 * published spots are public. Deleting is a soft delete: hidden everywhere, kept for history.
 * Activities belong to the tourist spot, so a new manager of the spot takes them over.
 */
export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED"

const OFFERING_SELECT = {
  id: true, name: true, activityId: true, spotId: true, photoUrl: true, photoUrls: true, description: true,
  bestTimeToVisit: true, accessInfo: true, visitorTips: true, whatToBring: true, safetyReminders: true,
  isActive: true, approvalStatus: true, rejectionReason: true, reviewedAt: true, createdAt: true, updatedAt: true,
  activity: { select: { id: true, name: true, slug: true, icon: true, coverImage: true, isActive: true } },
  spot: { select: { id: true, name: true, slug: true, coverImage: true, address: true, barangay: true, shortDesc: true, status: true } },
} as const

export const offeringName = (o: { name: string | null; activity?: { name: string } | null }) => o.name ?? o.activity?.name ?? "Activity"

/**
 * Keeps TouristSpot.activities (read by the itinerary generator and spot filters) equal to the spot's
 * approved activities that still use an official Things to Do category.
 */
export async function syncSpotActivities(spotId: string) {
  const active = await prisma.activityOffering.findMany({
    where: { spotId, isActive: true, deletedAt: null, approvalStatus: "APPROVED", activityId: { not: null }, activity: { isActive: true } },
    select: { activityId: true },
  })
  await prisma.touristSpot.update({ where: { id: spotId }, data: { activities: { set: active.map((o) => ({ id: o.activityId! })) } } })
}

/** A spot's activities: all not deleted (manager), or only the public ones. */
export async function getOfferingsForSpot(spotId: string, { activeOnly = false } = {}) {
  return prisma.activityOffering.findMany({
    where: { spotId, deletedAt: null, ...(activeOnly && { isActive: true, approvalStatus: "APPROVED" }) },
    select: OFFERING_SELECT,
    orderBy: { createdAt: "asc" },
  })
}

export async function getOfferingById(id: string) {
  return prisma.activityOffering.findFirst({ where: { id, deletedAt: null }, select: OFFERING_SELECT })
}

export interface ThingToDoFields {
  name: string
  photoUrls: string[]
  description: string
  accessInfo?: string | null
  bestTimeToVisit?: string | null
  visitorTips?: string | null
}
const fields = (d: ThingToDoFields) => ({ ...d, photoUrl: d.photoUrls[0] ?? null })

/** A manager's new activity: Pending Approval, and the Admin is told. */
export async function createThingToDo(spotId: string, managerId: string, d: ThingToDoFields) {
  const o = await prisma.activityOffering.create({
    data: { ...fields(d), spotId, createdById: managerId, approvalStatus: "PENDING", isActive: true },
    select: { id: true, spot: { select: { name: true } } },
  })
  await notifyAdmins("New Activity Submitted", `${d.name} at ${o.spot.name} is waiting for your review.`, o.id)
  return o
}

/** Any edit goes back to Pending Approval and leaves the public site until approved again. */
export async function updateThingToDo(id: string, d: ThingToDoFields) {
  const before = await prisma.activityOffering.findFirst({ where: { id, deletedAt: null }, select: { approvalStatus: true } })
  if (!before) return null
  const o = await prisma.activityOffering.update({
    where: { id },
    data: { ...fields(d), approvalStatus: "PENDING", rejectionReason: null, reviewedAt: null, reviewedById: null },
    select: { id: true, spotId: true, spot: { select: { name: true } } },
  })
  await syncSpotActivities(o.spotId)
  await notifyAdmins(before.approvalStatus === "REJECTED" ? "Rejected Activity Corrected and Resubmitted" : "Approved Activity Updated for Review",
    `${d.name} at ${o.spot.name} is waiting for your review.`, o.id)
  return o
}

/** Soft delete: off the public site and the active lists; the record stays. */
export async function softDeleteThingToDo(id: string) {
  const o = await prisma.activityOffering.update({ where: { id }, data: { deletedAt: new Date() }, select: { spotId: true } })
  await syncSpotActivities(o.spotId)
  return o
}

/** Admin: the activities to review, newest first. */
export async function getThingsToDoForReview(status?: ApprovalStatus) {
  return prisma.activityOffering.findMany({
    where: { deletedAt: null, ...(status ? { approvalStatus: status } : {}) },
    select: { ...OFFERING_SELECT, createdBy: { select: { name: true, email: true } } },
    orderBy: [{ updatedAt: "desc" }],
  })
}

export async function countThingsToDo() {
  const rows = await prisma.activityOffering.groupBy({ by: ["approvalStatus"], where: { deletedAt: null }, _count: true })
  return Object.fromEntries(rows.map((r) => [r.approvalStatus, r._count])) as Partial<Record<ApprovalStatus, number>>
}

/** Admin approves or rejects (with a reason); the spot's manager is told. Admins never edit or delete. */
export async function reviewThingToDo(id: string, adminId: string, decision: "APPROVED" | "REJECTED", reason?: string | null) {
  // Deleted activities can't be approved or rejected
  if (!(await prisma.activityOffering.findFirst({ where: { id, deletedAt: null }, select: { id: true } }))) return null
  const o = await prisma.activityOffering.update({
    where: { id },
    data: { approvalStatus: decision, rejectionReason: decision === "REJECTED" ? reason ?? null : null, reviewedAt: new Date(), reviewedById: adminId },
    select: { id: true, name: true, spotId: true, activity: { select: { name: true } }, spot: { select: { name: true, slug: true, managerId: true } } },
  })
  await syncSpotActivities(o.spotId)
  const title = decision === "APPROVED" ? "Activity Approved" : "Activity Rejected"
  const message = decision === "APPROVED" ? `${offeringName(o)} at ${o.spot.name} is now on the website.` : `${offeringName(o)} was rejected: ${reason}`
  await notifyManagers(o.spot.managerId, { title, message, type: decision === "APPROVED" ? "SUCCESS" : "WARNING", link: `/manager/activities?highlight=${o.id}` })
    .catch((err) => console.error("[things-to-do] notify manager failed", err))
  return o
}

async function notifyAdmins(title: string, message: string, id: string) {
  await notifyAdminsAndManager(null, { title, message, type: "INFO", link: `/admin/activities?highlight=${id}` }).catch((err) => console.error("[things-to-do] notify admins failed", err))
}

// ─── Public ──────────────────────────────────────────────────────────────────

const PUBLIC_WHERE = { isActive: true, deletedAt: null, approvalStatus: "APPROVED", spot: { status: "PUBLISHED" as const } }

/** One approved activity of a published spot, for its own page. */
export async function getPublicThingToDo(spotSlug: string, id: string) {
  return prisma.activityOffering.findFirst({
    where: { id, ...PUBLIC_WHERE, spot: { slug: spotSlug, status: "PUBLISHED" } },
    select: {
      id: true, name: true, photoUrl: true, photoUrls: true, description: true, bestTimeToVisit: true, accessInfo: true, visitorTips: true,
      whatToBring: true, safetyReminders: true, activity: { select: { name: true, coverImage: true } },
      spot: { select: { id: true, name: true, slug: true, address: true, barangay: true, lat: true, lng: true, coverImage: true, contactPhone: true, facebookUrl: true, googleMapsUrl: true } },
    },
  })
}

/** Old links (/activities/<category>/<spot>) find the spot's approved activity of that category. */
export async function findPublicThingToDoByCategory(activitySlug: string, spotSlug: string) {
  return prisma.activityOffering.findFirst({ where: { ...PUBLIC_WHERE, activity: { slug: activitySlug }, spot: { slug: spotSlug, status: "PUBLISHED" } }, select: { id: true } })
}
