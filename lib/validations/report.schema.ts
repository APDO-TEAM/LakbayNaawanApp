import { z } from "zod"
import { reportPeriodError } from "@/lib/utils/report-period"

export const reportFiltersSchema = z.object({
  type: z.enum(["MONTHLY", "QUARTERLY", "CUSTOM"]),
  year: z.number().int().min(2020).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
  quarter: z.number().int().min(1).max(4).optional() as z.ZodOptional<z.ZodType<1 | 2 | 3 | 4>>,
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  spotId: z.string().optional(),
}).superRefine((d, ctx) => {
  // #365: Monthly, Quarterly and Custom periods — no future periods, no end before start
  const message = reportPeriodError(d)
  if (message) ctx.addIssue({ code: "custom", message, path: [d.type === "CUSTOM" ? "dateTo" : d.type === "MONTHLY" ? "month" : "quarter"] })
})

export type ReportFiltersInput = z.infer<typeof reportFiltersSchema>

export const exportParamsSchema = z.object({
  format: z.enum(["excel", "csv"]).default("excel"),
  type: z.enum(["visitors", "feedback", "report"]).default("report"),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  spotId: z.string().optional(),
})

export type ExportParamsInput = z.infer<typeof exportParamsSchema>
