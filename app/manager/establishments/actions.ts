"use server"

import { revalidatePath } from "next/cache"
import { requireManager } from "@/lib/auth/require-manager"
import { prisma } from "@/lib/db/prisma"
import { createApplication, getReusablePermit } from "@/lib/services/establishment-applications.service"
import { writeAuditLog } from "@/lib/services/audit.service"
import { establishmentApplicationSchema } from "@/lib/validations/establishment-application.schema"

type ActionResult<T = void> = { success: true; data: T } | { success: false; error: string }

/**
 * "+ Add Establishment" from the manager panel. The applicant identity always
 * comes from the signed-in account (never the form), so approval links the
 * new listing to this same manager instead of creating another account.
 */
export async function submitManagerApplicationAction(
  formData: unknown,
  options: { useExistingPermit: boolean }
): Promise<ActionResult<{ id: string }>> {
  const session = await requireManager()
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: session.user.id },
    select: { name: true, email: true, phone: true },
  })

  let businessPermitKey = (formData as { businessPermitKey?: string })?.businessPermitKey
  if (options.useExistingPermit) {
    const permit = await getReusablePermit(user.email)
    if (!permit) return { success: false, error: "No verified business permit is on file — please upload one." }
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

  const application = await createApplication(parsed.data)
  await writeAuditLog({
    userId: session.user.id,
    action: "CREATE",
    entity: "EstablishmentApplication",
    entityId: application.id,
    newValues: { name: parsed.data.name, type: parsed.data.establishmentType, reusedPermit: options.useExistingPermit },
  })
  revalidatePath("/manager/establishments")
  return { success: true, data: { id: application.id } }
}
