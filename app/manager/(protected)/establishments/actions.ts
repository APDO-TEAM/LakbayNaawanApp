"use server"

import { friendlyDbErrors } from "@/lib/actions/friendly-db-errors"
import { submissionKey } from "@/lib/db/save-once"
import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { prisma } from "@/lib/db/prisma"
import { createApplication, getVerifiedPermitForApplicant } from "@/lib/services/establishment-applications.service"
import { writeAuditLogOnce } from "@/lib/services/audit.service"
import { establishmentApplicationSchema } from "@/lib/validations/establishment-application.schema"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

/**
 * "+ Add Establishment" from the manager panel. The applicant identity always
 * comes from the signed-in account (never the form), so approval links the
 * new listing to this same manager instead of creating another account.
 */
async function _submitManagerApplicationAction(
  formData: unknown,
  /** Approved application whose verified permit to reuse; omit to use the uploaded one. */
  options: { existingPermitApplicationId?: string | null },
  /** The form's submission key — the same when Submit is pressed again (#155). */
  key?: unknown
): Promise<ActionResult<{ id: string }>> {
  const session = await requireManager()
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: { name: true, email: true, phone: true },
  })

  let businessPermitKey = (formData as { businessPermitKey?: string })?.businessPermitKey
  if (options.existingPermitApplicationId) {
    const permit = await getVerifiedPermitForApplicant(user.email, options.existingPermitApplicationId)
    if (!permit) return { success: false, error: "That business permit isn't one of your verified permits — choose another or upload one." }
    businessPermitKey = permit.businessPermitKey
  }

  const parsed = establishmentApplicationSchema.safeParse({
    ...(formData as object),
    applicantName: user.name ?? user.email,
    applicantEmail: user.email,
    applicantPhone: user.phone ?? undefined,
    businessPermitKey,
  })
  if (!parsed.success) return { success: false, error: parsed.error.issues[0].message }

  const application = await createApplication(parsed.data, submissionKey(key))
  await writeAuditLogOnce({
    userId: session.user.id,
    action: "CREATE",
    entity: "EstablishmentApplication",
    entityId: application.id,
    newValues: { name: parsed.data.name, type: parsed.data.establishmentType, reusedPermit: !!options.existingPermitApplicationId },
  })
  revalidatePath("/manager/establishments")
  return { success: true, data: { id: application.id } }
}

// A dropped database connection gives the form a clear message instead of an error page (#154)
export const submitManagerApplicationAction = friendlyDbErrors(_submitManagerApplicationAction)
