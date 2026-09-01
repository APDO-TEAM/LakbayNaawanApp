import { prisma } from "@/lib/db/prisma"
import type { FeeScheduleDayType } from "@prisma/client"

export interface FeeScheduleInput {
  name: string
  dayType: FeeScheduleDayType
  startTime?: string | null
  endTime?: string | null
  adultFee: number
  childFee: number
  seniorFee: number
  isActive: boolean
}

export async function getFeeSchedules(spotId: string) {
  return prisma.entranceFeeSchedule.findMany({
    where: { spotId },
    orderBy: { order: "asc" },
  })
}

export async function getActiveFeeSchedules(spotId: string) {
  return prisma.entranceFeeSchedule.findMany({
    where: { spotId, isActive: true },
    orderBy: { order: "asc" },
  })
}

// Replaces the full schedule list for a spot in one go — mirrors the
// cottage-rates admin UX (edit rows client-side, save the whole set at once).
export async function replaceFeeSchedules(spotId: string, schedules: FeeScheduleInput[]) {
  await prisma.$transaction([
    prisma.entranceFeeSchedule.deleteMany({ where: { spotId } }),
    ...schedules.map((s, order) =>
      prisma.entranceFeeSchedule.create({
        data: { spotId, order, ...s },
      })
    ),
  ])
}

// Matches the documented resolution order: Holiday Rate > Night Rate > Weekend
// Rate > Regular Rate. "Night Rate" is just a DAILY-dayType schedule with a
// time window (e.g. 6PM–12AM); "Regular Rate" is WEEKDAY.
const DAY_TYPE_PRIORITY: Record<FeeScheduleDayType, number> = {
  HOLIDAY: 4,
  DAILY: 3,
  WEEKEND: 2,
  WEEKDAY: 1,
}

function timeToMinutes(t: string): number {
  const [h, m] = t.split(":").map(Number)
  return h * 60 + m
}

function isWithinTimeWindow(nowMinutes: number, startTime: string, endTime: string): boolean {
  const start = timeToMinutes(startTime)
  const end = timeToMinutes(endTime)
  // Overnight window (e.g. 18:00–00:00 next day)
  if (end <= start) return nowMinutes >= start || nowMinutes < end
  return nowMinutes >= start && nowMinutes < end
}

/**
 * Picks the schedule that applies right now, following the documented
 * priority order: Holiday > Night (Daily + time window) > Weekend > Regular
 * (Weekday). There's no PH holiday calendar wired in, so a Holiday-dayType
 * schedule only wins when the admin has manually flipped it active for that
 * actual holiday — once active, it's treated as "today is a holiday" and
 * wins over everything else, per the stated priority.
 */
export function resolveEffectiveSchedule<
  T extends { dayType: FeeScheduleDayType; startTime: string | null; endTime: string | null; isActive: boolean },
>(schedules: T[], now = new Date()): T | null {
  const isWeekend = now.getDay() === 0 || now.getDay() === 6
  const nowMinutes = now.getHours() * 60 + now.getMinutes()

  const candidates = schedules.filter((s) => {
    if (!s.isActive) return false
    if (s.dayType === "WEEKEND" && !isWeekend) return false
    if (s.dayType === "WEEKDAY" && isWeekend) return false
    if (s.startTime && s.endTime && !isWithinTimeWindow(nowMinutes, s.startTime, s.endTime)) return false
    return true
  })

  if (candidates.length === 0) return null

  return candidates.sort((a, b) => DAY_TYPE_PRIORITY[b.dayType] - DAY_TYPE_PRIORITY[a.dayType])[0]
}

export function getStartingAdultFee(
  schedules: { adultFee: number; isActive: boolean }[],
  fallback: number | null
): number | null {
  const activeFees = schedules.filter((s) => s.isActive).map((s) => s.adultFee)
  if (activeFees.length > 0) return Math.min(...activeFees)
  return fallback
}
