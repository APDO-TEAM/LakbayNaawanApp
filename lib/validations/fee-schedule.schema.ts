import { z } from "zod"

export const FEE_SCHEDULE_DAY_TYPES = ["DAILY", "WEEKDAY", "WEEKEND", "HOLIDAY"] as const

export const FEE_SCHEDULE_DAY_TYPE_LABELS: Record<typeof FEE_SCHEDULE_DAY_TYPES[number], string> = {
  DAILY: "Whole Day (Everyday)",
  WEEKDAY: "Weekdays (Mon–Fri)",
  WEEKEND: "Weekends (Sat–Sun)",
  HOLIDAY: "Holidays (Special Days)",
}

export const feeScheduleSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters").max(60, "Name is too long"),
    dayType: z.enum(FEE_SCHEDULE_DAY_TYPES).default("DAILY"),
    startTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM format")
      .optional()
      .nullable(),
    endTime: z
      .string()
      .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM format")
      .optional()
      .nullable(),
    adultFee: z.number().min(0, "Fee can't be negative"),
    childFee: z.number().min(0, "Fee can't be negative"),
    seniorFee: z.number().min(0, "Fee can't be negative"),
    isActive: z.boolean().default(true),
  })
  .refine((data) => Boolean(data.startTime) === Boolean(data.endTime), {
    message: "Set both a start and end time, or leave both empty for whole day",
    path: ["endTime"],
  })

export type FeeScheduleInput = z.infer<typeof feeScheduleSchema>
