import { prisma } from "@/lib/db/prisma"
import { hash } from "bcryptjs"
import type { ApplicationEstablishmentType, ApplicationStatus } from "@prisma/client"
import { slugify } from "@/lib/utils/format"
import { generateTempPassword } from "@/lib/utils/password"
import {
  sendManagerCredentialsEmail,
  sendApplicationApprovedEmail,
  sendApplicationRejectedEmail,
} from "@/lib/services/email.service"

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
  status: true,
  rejectionReason: true,
  reviewedByUserId: true,
  reviewedBy: { select: { id: true, name: true, email: true } },
  reviewedAt: true,
  createdEntityId: true,
  managerCredentialsEmailSent: true,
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

export async function createApplication(data: {
  establishmentType: ApplicationEstablishmentType
  name: string
  description: string
  shortDesc?: string
  address: string
  barangay?: string
  lat?: number
  lng?: number
  contactPhone?: string
  applicantName: string
  applicantEmail: string
  applicantPhone?: string
  businessPermitKey: string
}) {
  return prisma.establishmentApplication.create({
    data: { ...data, status: "PENDING" },
    select: { id: true },
  })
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
  managerCredentials: { email: string; tempPassword: string; emailSent: boolean } | null
  linkedExistingManager: boolean
}

// Approving an application both publishes the establishment and grants its
// applicant manager access — reusing an existing account (by email) instead
// of creating a duplicate when the same person already manages something
// else, in line with one manager being able to oversee multiple
// establishments across types (section 8), rather than one account per
// establishment.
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

  const shortDesc = application.shortDesc?.trim() || application.description.slice(0, 200)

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
        description: application.description,
        shortDesc,
        address: application.address,
        barangay: application.barangay,
        lat: application.lat ?? 0,
        lng: application.lng ?? 0,
        contactPhone: application.contactPhone,
        status: "PUBLISHED",
        managerId,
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
        description: application.description,
        shortDesc,
        address: application.address,
        barangay: application.barangay,
        lat: application.lat,
        lng: application.lng,
        contactPhone: application.contactPhone,
        availability: "AVAILABLE",
        recommendedMeals: [],
        managerId,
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
        description: application.description,
        shortDesc,
        address: application.address,
        barangay: application.barangay,
        lat: application.lat,
        lng: application.lng,
        contactPhone: application.contactPhone,
        status: "PUBLISHED",
        managerId,
      },
      select: { id: true },
    })
    entityId = accommodation.id
  }

  let emailSent = false
  if (managerCredentials) {
    const result = await sendManagerCredentialsEmail({
      to: managerCredentials.email,
      name: application.applicantName,
      tempPassword: managerCredentials.tempPassword,
      spotName: application.name,
    })
    emailSent = result.sent
  } else {
    const result = await sendApplicationApprovedEmail({
      to: application.applicantEmail,
      name: application.applicantName,
      establishmentName: application.name,
      hasExistingAccount: true,
    })
    emailSent = result.sent
  }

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
    managerCredentials: managerCredentials ? { ...managerCredentials, emailSent } : null,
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
export async function retryManagerCredentialsEmail(applicationId: string): Promise<{ sent: boolean }> {
  const application = await prisma.establishmentApplication.findUnique({ where: { id: applicationId } })
  if (!application || application.status !== "APPROVED") {
    throw new Error("Only approved applications can have their credentials email retried.")
  }

  const manager = await prisma.user.findUnique({ where: { email: application.applicantEmail } })
  if (!manager) throw new Error("Manager account not found.")

  // The temp password itself is never stored, so retrying issues a fresh one.
  const tempPassword = generateTempPassword()
  await prisma.user.update({ where: { id: manager.id }, data: { password: await hash(tempPassword, 12) } })

  const result = await sendManagerCredentialsEmail({
    to: application.applicantEmail,
    name: application.applicantName,
    tempPassword,
    spotName: application.name,
  })

  await prisma.establishmentApplication.update({
    where: { id: applicationId },
    data: { managerCredentialsEmailSent: result.sent },
  })

  return result
}
