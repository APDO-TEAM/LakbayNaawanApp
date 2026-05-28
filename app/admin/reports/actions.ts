"use server"

import { requireAdmin } from "@/lib/auth/require-admin"
import { generateTourismReport } from "@/lib/services/reports.service"
import { reportFiltersSchema } from "@/lib/validations/report.schema"

type ActionResult<T> = { success: true; data: T } | { success: false; error: string }

export async function generateReportAction(
  formData: unknown
): Promise<ActionResult<Awaited<ReturnType<typeof generateTourismReport>>>> {
  await requireAdmin()

  const parsed = reportFiltersSchema.safeParse(formData)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const report = await generateTourismReport(parsed.data as Parameters<typeof generateTourismReport>[0])
  return { success: true, data: report }
}
