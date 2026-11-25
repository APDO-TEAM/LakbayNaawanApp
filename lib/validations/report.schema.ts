import { z } from "zod"

export const reportFiltersSchema = z.object({
  type: z.enum(["MONTHLY", "QUARTERLY", "CUSTOM"]),
  year: z.number().int().min(2020).max(2100).optional(),
  month: z.number().int().min(1).max(12).optional(),
  quarter: z.number().int().min(1).max(4).optional() as z.ZodOptional<z.ZodType<1 | 2 | 3 | 4>>,
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  spotId: z.string().optional(),
}).refine(
  (d) => {
    if (d.type === "MONTHLY") return !!d.month && !!d.year
    if (d.type === "QUARTERLY") return !!d.quarter && !!d.year
    if (d.type === "CUSTOM") return !!d.dateFrom && !!d.dateTo
    return true
  },
  { message: "Report period fields are required for the selected report type." }
).refine(
  (d) => {
    if (d.type === "CUSTOM" && d.dateFrom && d.dateTo) {
      return new Date(d.dateFrom) <= new Date(d.dateTo)
    }
    return true
  },
  { message: "Please select a valid date range.", path: ["dateTo"] }
)

export type ReportFiltersInput = z.infer<typeof reportFiltersSchema>

export const exportParamsSchema = z.object({
  format: z.enum(["excel", "csv"]).default("excel"),
  type: z.enum(["visitors", "feedback", "report"]).default("report"),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  spotId: z.string().optional(),
})

export type ExportParamsInput = z.infer<typeof exportParamsSchema>
