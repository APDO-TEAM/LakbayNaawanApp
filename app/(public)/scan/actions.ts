"use server"

import { headers } from "next/headers"
import { revalidatePath } from "next/cache"
import { prisma } from "@/lib/db/prisma"
import { createVisitorLog } from "@/lib/services/visitor-logs.service"
import { notifyAdminsAndManager } from "@/lib/services/notifications.service"
import { visitorLogSchema } from "@/lib/validations/visitor-log.schema"
import { rateLimit, RATE_LIMITS } from "@/lib/security/rate-limit"
import { logger } from "@/lib/logger"

type ActionResult<T = void> =
  | { success: true; data: T }
  | { success: false; error: string }

export async function submitVisitorLogAction(
  spotId: string,
  formData: unknown
): Promise<ActionResult<{ id: string }>> {
  // Rate limiting
  const headersList = await headers()
  const ip = headersList.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown"
  const rl = rateLimit(`scan:${ip}`, RATE_LIMITS.QR_SUBMISSION)
  if (!rl.allowed) {
    logger.warn("Rate limit hit for QR scan", { ip, spotId })
    return { success: false, error: "Too many check-ins from your location. Please wait a few minutes." }
  }

  // Validate spot ID is a valid cuid (basic protection)
  if (!spotId || typeof spotId !== "string" || spotId.length > 50) {
    return { success: false, error: "Invalid destination." }
  }

  const spot = await prisma.touristSpot.findUnique({
    where: { id: spotId },
    select: { id: true, name: true, status: true, managerId: true },
  })
  if (!spot || spot.status !== "PUBLISHED") {
    return { success: false, error: "This destination is not available." }
  }

  const parsed = visitorLogSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const log = await createVisitorLog({
    spotId,
    ...parsed.data,
    source: "QR",
  })

  await notifyAdminsAndManager(spot.managerId, {
    title: "New Visitor Check-in",
    message: `${parsed.data.visitorName ?? "A visitor"} (group of ${parsed.data.groupSize}) checked in at ${spot.name}.`,
    type: "SUCCESS",
    link: `/manager/visitors`,
  })

  revalidatePath(`/admin/visitors`)
  return { success: true, data: { id: log.id } }
}
