import { DETAILS_MARKER, parseApplicationDetails } from "@/lib/services/application-details"
import { prisma } from "@/lib/db/prisma"
import { saveOnce } from "@/lib/db/save-once"
import { createNotification, notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { hash } from "bcryptjs"
import type { ApplicationEstablishmentType, ApplicationStatus } from "@prisma/client"
import { slugify } from "@/lib/utils/format"
import { generateTempPassword } from "@/lib/utils/password"
import {
  sendManagerCredentialsEmail,
  sendApplicationApprovedEmail,
  sendApplicationRejectedEmail,
  type EmailStatus,
  type EmailResult,
} from "@/lib/services/email.service"
import {
  APPLICATION_DINING_MEAL_LABELS,
  applicationRoomSchema,
  type ApplicationRoom,
  type EstablishmentApplicationInput,
} from "@/lib/validations/establishment-application.schema"

const APPLICATION_SELECT = {
  id: true,
  establishmentType: true,
  name: true,
  description: true,
  shortDesc: true,
  address: true,
  barangay: true,
  lat: true,
  lng: true,
  contactPhone: true,
  applicantName: true,
  applicantEmail: true,
  applicantPhone: true,
  businessPermitKey: true,
  photoUrls: true,
  menuPhotoUrls: true,
  accommodationType: true,
  rooms: true,
  status: true,
  rejectionReason: true,
  reviewedByUserId: true,
  reviewedBy: { select: { id: true, name: true, email: true } },
  reviewedAt: true,
  createdEntityId: true,
  managerCredentialsEmailSent: true,
  seenByAdminAt: true,
  createdAt: true,
  updatedAt: true,
} as const

export interface GetApplicationsParams {
  status?: ApplicationStatus | "ALL"
  establishmentType?: ApplicationEstablishmentType | "ALL"
  search?: string
  page?: number
  pageSize?: number
}

export async function getApplications({
  status,
  establishmentType,
  search,
  page = 1,
  pageSize = 20,
}: GetApplicationsParams = {}) {
  const where = {
    AND: [
      status && status !== "ALL" ? { status } : {},
      establishmentType && establishmentType !== "ALL" ? { establishmentType } : {},
      search
        ? {
            OR: [
              { name: { contains: search, mode: "insensitive" as const } },
              { applicantName: { contains: search, mode: "insensitive" as const } },
              { applicantEmail: { contains: search, mode: "insensitive" as const } },
            ],
          }
        : {},
    ],
  }

  const [applications, total] = await Promise.all([
    prisma.establishmentApplication.findMany({
      where,
      select: APPLICATION_SELECT,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.establishmentApplication.count({ where }),
  ])

  return { applications, total, totalPages: Math.ceil(total / pageSize) }
}

export async function getApplicationById(id: string) {
  return prisma.establishmentApplication.findUnique({ where: { id }, select: APPLICATION_SELECT })
}

// EstablishmentApplication only has columns for the fields every type
// shares (name/description/address/lat/lng/contactPhone/etc. — see
// prisma/schema.prisma). The richer, type-specific fields the public form
// now collects (entrance fees, hours, amenities, external links, dietary
// tags, safety notes, ...) mirror what the Admin create-forms capture
// directly on TouristSpot/DiningEstablishment/Accommodation, but those
// columns don't exist on EstablishmentApplication itself, so there's
// nowhere to stage them between submission and the (often much later)
// admin approval step without a schema migration.
//
// Interim fix (no schema change): fold every extra field the applicant
// provided into a clearly labeled appendix on `description`, so nothing is
// silently dropped. The admin reviewer sees the full picture immediately
// (the application detail page already renders `description` in full), and
// once approved it becomes the published listing's description — ready for
// an admin/manager to promote into the proper structured fields via the
// normal edit form. See the TODO in approveApplication() for the follow-up
// schema change that would make this unnecessary.
async function composeDescription(data: EstablishmentApplicationInput): Promise<string> {
  const lines: string[] = []

  if (data.establishmentType === "DESTINATION") {
    if (data.categoryId) {
      const category = await prisma.category.findUnique({ where: { id: data.categoryId }, select: { name: true } })
      if (category) lines.push(`Suggested category: ${category.name}`)
    }
    if (data.amenityIds.length > 0) {
      const amenities = await prisma.amenity.findMany({ where: { id: { in: data.amenityIds } }, select: { name: true } })
      if (amenities.length > 0) lines.push(`Amenities: ${amenities.map((a) => a.name).join(", ")}`)
    }
    if (data.activityIds.length > 0) {
      const activities = await prisma.activity.findMany({ where: { id: { in: data.activityIds } }, select: { name: true } })
      if (activities.length > 0) lines.push(`Activities: ${activities.map((a) => a.name).join(", ")}`)
    }
    if (data.adultFee != null || data.childFee != null || data.seniorFee != null) {
      const fees = [
        data.adultFee != null ? `Adult ₱${data.adultFee}` : null,
        data.childFee != null ? `Child ₱${data.childFee}` : null,
        data.seniorFee != null ? `Senior/PWD ₱${data.seniorFee}` : null,
      ].filter(Boolean)
      lines.push(`Entrance fees: ${fees.join(", ")}`)
    }
    if (data.openingTime || data.closingTime) {
      lines.push(`Operating hours: ${data.openingTime || "—"} to ${data.closingTime || "—"}`)
    }
    if (data.contactEmail) lines.push(`Contact email: ${data.contactEmail}`)
    if (data.website) lines.push(`Website: ${data.website}`)
    if (data.facebookUrl) lines.push(`Facebook: ${data.facebookUrl}`)
    if (data.googleMapsUrl) lines.push(`Google Maps: ${data.googleMapsUrl}`)
    if (data.safetyNotes) lines.push(`Safety notes: ${data.safetyNotes}`)
    if (data.travelTips) lines.push(`Travel tips: ${data.travelTips}`)
    if (data.rulesAndRegulations) lines.push(`Rules & regulations: ${data.rulesAndRegulations}`)
  } else if (data.establishmentType === "DINING") {
    if (data.recommendedMeals.length > 0) {
      lines.push(`Recommended for: ${data.recommendedMeals.map((m) => APPLICATION_DINING_MEAL_LABELS[m]).join(", ")}`)
    }
    if (data.tagIds.length > 0) {
      const tags = await prisma.diningTag.findMany({ where: { id: { in: data.tagIds } }, select: { name: true } })
      if (tags.length > 0) lines.push(`Food-type / dietary tags: ${tags.map((t) => t.name).join(", ")}`)
    }
    if (data.priceMin != null || data.priceMax != null) {
      lines.push(`Price range (per person): ₱${data.priceMin ?? "—"} – ₱${data.priceMax ?? "—"}`)
    }
    if (data.openingTime || data.closingTime) {
      lines.push(`Operating hours: ${data.openingTime || "—"} to ${data.closingTime || "—"}`)
    }
    if (data.avgWaitMinutes != null) lines.push(`Average wait time: ${data.avgWaitMinutes} minutes`)
    if (data.facebookUrl) lines.push(`Facebook: ${data.facebookUrl}`)
    if (data.googleMapsUrl) lines.push(`Google Maps: ${data.googleMapsUrl}`)
    if (data.specialties) lines.push(`Specialties / popular dishes: ${data.specialties}`)
    if (data.notes) lines.push(`Notes: ${data.notes}`)
  } else {
    if (data.amenityIds.length > 0) {
      const amenities = await prisma.amenity.findMany({ where: { id: { in: data.amenityIds } }, select: { name: true } })
      if (amenities.length > 0) lines.push(`Amenities: ${amenities.map((a) => a.name).join(", ")}`)
    }
    if (data.contactEmail) lines.push(`Contact email: ${data.contactEmail}`)
    if (data.website) lines.push(`Website: ${data.website}`)
    if (data.facebookUrl) lines.push(`Facebook: ${data.facebookUrl}`)
    if (data.googleMapsUrl) lines.push(`Google Maps: ${data.googleMapsUrl}`)
  }

  if (lines.length === 0) return data.description
  return `${data.description}\n\n${DETAILS_MARKER}\n${lines.join("\n")}`
}

export async function createApplication(data: EstablishmentApplicationInput, submissionKey?: string) {
  const description = await composeDescription(data)
  const { record: application, alreadySaved } = await saveOnce(
    submissionKey,
    (key) => prisma.establishmentApplication.findUnique({ where: { submissionKey: key }, select: { id: true } }),
    () => prisma.establishmentApplication.create({
    data: {
      submissionKey,
      establishmentType: data.establishmentType,
      name: data.name,
      description,
      shortDesc: data.shortDesc,
      address: data.address,
      barangay: data.barangay,
      lat: data.lat,
      lng: data.lng,
      contactPhone: data.contactPhone,
      applicantName: data.applicantName,
      applicantEmail: data.applicantEmail,
      applicantPhone: data.applicantPhone,
      businessPermitKey: data.businessPermitKey,
      photoUrls: data.photoUrls,
      menuPhotoUrls: data.establishmentType === "DINING" ? data.menuPhotoUrls : [],
      accommodationType: data.establishmentType === "ACCOMMODATION" ? data.accommodationType : null,
      rooms: data.establishmentType === "ACCOMMODATION" ? data.rooms : [],
      status: "PENDING",
    },
    select: { id: true },
  }))

  // Tell every admin right away (bell badge + link to the application).
  // A notification failure must not lose the applicant's submission.
  const typeLabel = { DESTINATION: "Tourist Spot", DINING: "Dining Establishment", ACCOMMODATION: "Accommodation" }[data.establishmentType]
  await notifyAdminsAndManager(null, {
    title: `New ${typeLabel} Application`,
    message: `${data.name} — submitted by ${data.applicantName} for admin review. Pending review.`,
    type: "INFO",
    link: applicationLink(application.id),
  }, { once: true }).catch((err) => console.error("[applications] failed to notify admins", err)) // once: submitted twice → one notification (#155)

  return Object.assign(application, { alreadySaved })
}

export const applicationLink = (id: string) => `/admin/applications/${id}`

// The applicant's own view of the application; a failed notification must not undo the review.
async function notifyApplicant(userId: string, data: { title: string; message: string; type: "SUCCESS" | "WARNING"; applicationId: string }) {
  await createNotification({
    userId,
    title: data.title,
    message: data.message,
    type: data.type,
    link: `/manager/establishments/applications/${data.applicationId}`,
  }).catch((err) => console.error("[applications] failed to notify applicant", err))
}

/** Applications no admin has opened yet ("New"). */
export async function countNewApplications() {
  return prisma.establishmentApplication.count({ where: { seenByAdminAt: null, status: { in: ["PENDING", "UNDER_REVIEW"] } } })
}

/**
 * First time an admin opens an application: clear its "New" marker and mark
 * that admin's notifications for it as read. The status itself stays
 * Pending Review until approved or rejected.
 */
export async function markApplicationSeen(id: string, adminUserId: string) {
  await prisma.$transaction([
    prisma.establishmentApplication.updateMany({ where: { id, seenByAdminAt: null }, data: { seenByAdminAt: new Date() } }),
    prisma.notification.updateMany({ where: { userId: adminUserId, link: applicationLink(id), isRead: false }, data: { isRead: true } }),
  ])
}

export async function markUnderReview(id: string) {
  return prisma.establishmentApplication.update({
    where: { id },
    data: { status: "UNDER_REVIEW" },
    select: { id: true, status: true },
  })
}

async function generateUniqueSlug(name: string, exists: (slug: string) => Promise<boolean>): Promise<string> {
  const base = slugify(name)
  let slug = base
  let suffix = 1
  while (await exists(slug)) {
    suffix += 1
    slug = `${base}-${suffix}`
  }
  return slug
}

export interface ApproveResult {
  entityId: string
  managerCredentials: { email: string; tempPassword: string; emailSent: boolean; emailStatus: EmailStatus; emailError?: string; emailDelivery?: "accepted" | "delivered" } | null
  linkedExistingManager: boolean
}

// TODO(schema): the Admin create-forms let the person creating the listing
// uncheck "Send account credentials automatically" (see
// tourist-spot-form.tsx) and decide right away, in the same action, whether
// the credentials email fires. The public application flow can't offer that
// same checkbox without a schema change: an applicant would set it at
// submission time, but it can only take effect later, at approval — often
// days afterward — so the choice has to be persisted on
// EstablishmentApplication in the meantime, and that model currently has no
// column for it. Adding `sendManagerCredentials Boolean @default(true)` to
// EstablishmentApplication and reading it below (instead of always sending)
// would close this gap. Left as a TODO rather than done here because this
// task is scoped to avoid schema.prisma changes. Note also that, unlike the
// admin flow — where the admin is present to hand a manager the temp
// password some other way if the email fails — a public applicant has no
// such fallback besides the existing "resend" action, which makes letting
// them opt out entirely less safe until that fallback exists too.
//
// Approving an application both publishes the establishment and grants its
// applicant manager access — reusing an existing account (by email) instead
// of creating a duplicate when the same person already manages something
// else, in line with one manager being able to oversee multiple
// establishments across types (section 8), rather than one account per
// establishment.
/** Reads an application's stored rooms defensively (JSON column). */
export function applicationRooms(value: unknown): ApplicationRoom[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((r) => {
    const parsed = applicationRoomSchema.safeParse(r)
    return parsed.success ? [parsed.data] : []
  })
}

export async function approveApplication(
  applicationId: string,
  reviewerId: string
): Promise<ApproveResult> {
  const application = await prisma.establishmentApplication.findUnique({ where: { id: applicationId } })
  if (!application) throw new Error("Application not found.")
  if (application.status === "APPROVED") {
    throw new Error("This application has already been approved.")
  }
  if (application.status === "REJECTED") {
    throw new Error("This application was already rejected and cannot be approved.")
  }

  // #358: every registration detail goes to its own field; the description is the applicant's own text
  const details = parseApplicationDetails(application.description)
  const description = details.description
  const shortDesc = application.shortDesc?.trim() || description.slice(0, 200)
  const byNames = async <T extends { id: string; name: string }>(names: string[], find: (names: string[]) => Promise<T[]>) =>
    names.length ? (await find(names)).map((r) => ({ id: r.id })) : []
  const insensitive = (names: string[]) => ({ OR: names.map((name) => ({ name: { equals: name, mode: "insensitive" as const } })) })
  const amenities = await byNames(details.amenityNames, (n) => prisma.amenity.findMany({ where: insensitive(n), select: { id: true, name: true } }))
  const links = { contactEmail: details.contactEmail, website: details.website, facebookUrl: details.facebookUrl, googleMapsUrl: details.googleMapsUrl }

  let managerId: string
  let managerCredentials: { email: string; tempPassword: string } | null = null
  let linkedExistingManager = false

  const existingUser = await prisma.user.findUnique({ where: { email: application.applicantEmail } })
  if (existingUser) {
    managerId = existingUser.id
    linkedExistingManager = true
  } else {
    const tempPassword = generateTempPassword()
    const newManager = await prisma.user.create({
      data: {
        name: application.applicantName,
        email: application.applicantEmail,
        phone: application.applicantPhone || undefined,
        password: await hash(tempPassword, 12),
        mustChangePassword: true, // #326
        role: "MANAGER",
        status: "ACTIVE",
      },
    })
    managerId = newManager.id
    managerCredentials = { email: application.applicantEmail, tempPassword }
  }

  let entityId: string

  if (application.establishmentType === "DESTINATION") {
    const slug = await generateUniqueSlug(application.name, async (s) => {
      const found = await prisma.touristSpot.findUnique({ where: { slug: s } })
      return !!found
    })
    const spot = await prisma.touristSpot.create({
      data: {
        name: application.name,
        slug,
        description,
        shortDesc,
        address: application.address,
        barangay: application.barangay,
        lat: application.lat ?? 0,
        lng: application.lng ?? 0,
        contactPhone: application.contactPhone,
        ...links,
        adultFee: details.adultFee, childFee: details.childFee, seniorFee: details.seniorFee,
        openingTime: details.openingTime, closingTime: details.closingTime,
        safetyNotes: details.safetyNotes, travelTips: details.travelTips, rulesAndRegulations: details.rulesAndRegulations,
        categoryId: details.categoryName
          ? (await prisma.category.findFirst({ where: { name: { equals: details.categoryName, mode: "insensitive" } }, select: { id: true } }))?.id
          : undefined,
        amenities: { connect: amenities },
        activities: { connect: await byNames(details.activityNames, (n) => prisma.activity.findMany({ where: insensitive(n), select: { id: true, name: true } })) },
        status: "PUBLISHED",
        managerId,
        coverImage: application.photoUrls[0] ?? null,
        images: { create: application.photoUrls.map((url, order) => ({ url, order, isCover: order === 0, alt: application.name })) },
      },
      select: { id: true },
    })
    entityId = spot.id
  } else if (application.establishmentType === "DINING") {
    const slug = await generateUniqueSlug(application.name, async (s) => {
      const found = await prisma.diningEstablishment.findUnique({ where: { slug: s } })
      return !!found
    })
    const dining = await prisma.diningEstablishment.create({
      data: {
        name: application.name,
        slug,
        description,
        shortDesc,
        address: application.address,
        barangay: application.barangay,
        lat: application.lat,
        lng: application.lng,
        contactPhone: application.contactPhone,
        website: details.website, facebookUrl: details.facebookUrl, googleMapsUrl: details.googleMapsUrl,
        openingTime: details.openingTime, closingTime: details.closingTime,
        priceMin: details.priceMin != null ? Math.round(details.priceMin) : undefined,
        priceMax: details.priceMax != null ? Math.round(details.priceMax) : undefined,
        avgWaitMinutes: details.avgWaitMinutes, specialties: details.specialties, notes: details.notes,
        tags: { connect: await byNames(details.tagNames, (n) => prisma.diningTag.findMany({ where: insensitive(n), select: { id: true, name: true } })) },
        availability: "AVAILABLE",
        recommendedMeals: details.recommendedMeals,
        managerId,
        coverImage: application.photoUrls[0] ?? null,
        images: {
          create: [
            ...application.photoUrls.map((url, order) => ({ url, order, isCover: order === 0, alt: application.name, imageType: "GENERAL" as const })),
            ...application.menuPhotoUrls.map((url, order) => ({ url, order, alt: `${application.name} menu`, imageType: "MENU" as const })),
          ],
        },
      },
      select: { id: true },
    })
    entityId = dining.id
  } else {
    const slug = await generateUniqueSlug(application.name, async (s) => {
      const found = await prisma.accommodation.findUnique({ where: { slug: s } })
      return !!found
    })
    const accommodation = await prisma.accommodation.create({
      data: {
        name: application.name,
        slug,
        description,
        shortDesc,
        address: application.address,
        barangay: application.barangay,
        lat: application.lat,
        lng: application.lng,
        contactPhone: application.contactPhone,
        ...links,
        amenities: { connect: amenities },
        status: "PUBLISHED",
        accommodationType: application.accommodationType,
        managerId,
        coverImage: application.photoUrls[0] ?? null,
        images: { create: application.photoUrls.map((url, order) => ({ url, order, isCover: order === 0, alt: application.name })) },
        // The rooms listed on the application become the listing's rooms
        roomTypes: {
          create: applicationRooms(application.rooms).map((r) => ({
            category: r.category || null, name: r.name, capacity: r.capacity, pricePerNight: r.pricePerNight,
          })),
        },
      },
      select: { id: true },
    })
    entityId = accommodation.id
  }

  const emailResult = managerCredentials
    ? await sendManagerCredentialsEmail({
        to: managerCredentials.email,
        name: application.applicantName,
        tempPassword: managerCredentials.tempPassword,
        spotName: application.name,
        establishmentType: application.establishmentType,
        address: application.address,
      })
    : await sendApplicationApprovedEmail({
        to: application.applicantEmail,
        name: application.applicantName,
        establishmentName: application.name,
        hasExistingAccount: true,
      })
  const emailSent = emailResult.sent

  await notifyApplicant(managerId, {
    title: "Application Approved",
    message: `${application.name} was approved. You can now manage it from your dashboard.`,
    type: "SUCCESS",
    applicationId,
  })

  await prisma.establishmentApplication.update({
    where: { id: applicationId },
    data: {
      status: "APPROVED",
      reviewedByUserId: reviewerId,
      reviewedAt: new Date(),
      createdEntityId: entityId,
      managerCredentialsEmailSent: emailSent,
    },
  })

  return {
    entityId,
    managerCredentials: managerCredentials
      ? { ...managerCredentials, emailSent, emailStatus: emailResult.status, emailError: emailResult.error, emailDelivery: emailResult.delivery }
      : null,
    linkedExistingManager,
  }
}

export async function rejectApplication(applicationId: string, reviewerId: string, reason: string) {
  const application = await prisma.establishmentApplication.findUnique({ where: { id: applicationId } })
  if (!application) throw new Error("Application not found.")
  if (application.status === "APPROVED") {
    throw new Error("This application was already approved and cannot be rejected.")
  }

  await prisma.establishmentApplication.update({
    where: { id: applicationId },
    data: {
      status: "REJECTED",
      rejectionReason: reason,
      reviewedByUserId: reviewerId,
      reviewedAt: new Date(),
    },
  })

  // Only an applicant who already has a manager account can see a notification
  const applicant = await prisma.user.findUnique({ where: { email: application.applicantEmail }, select: { id: true } })
  if (applicant) {
    await notifyApplicant(applicant.id, {
      title: "Application Rejected",
      message: `${application.name} was not approved. Reason: ${reason}`,
      type: "WARNING",
      applicationId,
    })
  }

  await sendApplicationRejectedEmail({
    to: application.applicantEmail,
    name: application.applicantName,
    establishmentName: application.name,
    reason,
  })
}

// Lets an admin retry delivery after an SMTP outage — only meaningful for
// applications that created a brand-new manager account (an existing-account
// approval sends a different, non-credential email that isn't retried here).
export async function retryManagerCredentialsEmail(applicationId: string): Promise<EmailResult> {
  const application = await prisma.establishmentApplication.findUnique({ where: { id: applicationId } })
  if (!application || application.status !== "APPROVED") {
    throw new Error("Only approved applications can have their credentials email retried.")
  }

  const manager = await prisma.user.findUnique({ where: { email: application.applicantEmail } })
  if (!manager) throw new Error("Manager account not found.")

  // The temp password itself is never stored, so retrying issues a fresh one.
  const tempPassword = generateTempPassword()
  await prisma.user.update({ where: { id: manager.id }, data: { password: await hash(tempPassword, 12), mustChangePassword: true } })

  // #356: to the manager's registered login email (the account's, in case it was changed since)
  const result = await sendManagerCredentialsEmail({
    to: manager.email,
    name: application.applicantName,
    tempPassword,
    spotName: application.name,
    establishmentType: application.establishmentType,
    address: application.address,
  })

  await prisma.establishmentApplication.update({
    where: { id: applicationId },
    data: { managerCredentialsEmailSent: result.sent },
  })

  return result
}

/** A manager's own applications that haven't become listings yet (pending, under review, rejected). */
export async function getOpenApplicationsForApplicant(email: string) {
  return prisma.establishmentApplication.findMany({
    where: { applicantEmail: { equals: email, mode: "insensitive" }, status: { not: "APPROVED" } },
    select: { id: true, name: true, establishmentType: true, status: true, rejectionReason: true, createdAt: true, address: true, photoUrls: true },
    orderBy: { createdAt: "desc" },
  })
}

/**
 * The applicant's already-verified business permits — one per distinct
 * permit file, from APPROVED applications — to reuse when adding another
 * establishment covered by the same permit (Revision Report v2 §3.4).
 */
export async function getVerifiedPermits(email: string) {
  const apps = await prisma.establishmentApplication.findMany({
    where: { applicantEmail: { equals: email, mode: "insensitive" }, status: "APPROVED" },
    select: { id: true, name: true, businessPermitKey: true, reviewedAt: true },
    orderBy: { reviewedAt: "desc" },
  })
  const seen = new Set<string>()
  return apps.filter((a) => !seen.has(a.businessPermitKey) && seen.add(a.businessPermitKey))
}

/** A verified permit, only if that approved application belongs to this applicant. */
export async function getVerifiedPermitForApplicant(email: string, applicationId: string) {
  return prisma.establishmentApplication.findFirst({
    where: { id: applicationId, applicantEmail: { equals: email, mode: "insensitive" }, status: "APPROVED" },
    select: { businessPermitKey: true },
  })
}
