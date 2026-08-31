import { describe, it, expect } from "vitest"
import { visitorLogSchema } from "@/lib/validations/visitor-log.schema"
import { feedbackSchema } from "@/lib/validations/feedback.schema"
import { tripDetailsSchema } from "@/lib/validations/itinerary.schema"

describe("visitorLogSchema", () => {
  const validLog = {
    visitorName: "Juan dela Cruz",
    groupSize: 5,
    maleCount: 3,
    femaleCount: 2,
    residence: "Cagayan de Oro City",
  }

  it("validates a valid log", () => {
    const result = visitorLogSchema.safeParse(validLog)
    expect(result.success).toBe(true)
  })

  it("rejects missing required fields", () => {
    const result = visitorLogSchema.safeParse({ groupSize: 1 })
    expect(result.success).toBe(false)
  })

  it("rejects when male + female count exceeds group size", () => {
    const result = visitorLogSchema.safeParse({
      ...validLog,
      groupSize: 3,
      maleCount: 2,
      femaleCount: 2, // total 4 > 3
    })
    expect(result.success).toBe(false)
  })

  it("rejects group size of 0", () => {
    const result = visitorLogSchema.safeParse({ ...validLog, groupSize: 0 })
    expect(result.success).toBe(false)
  })
})

describe("feedbackSchema", () => {
  it("validates valid feedback", () => {
    const result = feedbackSchema.safeParse({ rating: 5, comment: "Great place!" })
    expect(result.success).toBe(true)
  })

  it("rejects rating below 1", () => {
    const result = feedbackSchema.safeParse({ rating: 0 })
    expect(result.success).toBe(false)
  })

  it("rejects rating above 5", () => {
    const result = feedbackSchema.safeParse({ rating: 6 })
    expect(result.success).toBe(false)
  })

  it("allows feedback without comment", () => {
    const result = feedbackSchema.safeParse({ rating: 4 })
    expect(result.success).toBe(true)
  })
})

describe("tripDetailsSchema", () => {
  const validTrip = {
    startDate: "2025-06-01",
    startingLocation: "Cagayan de Oro City",
    numberOfDays: 2,
    adultCount: 2,
    childCount: 1,
    seniorCount: 1,
    budget: 5000,
  }

  it("validates a valid trip", () => {
    const result = tripDetailsSchema.safeParse(validTrip)
    expect(result.success).toBe(true)
  })

  it("rejects days exceeding maximum of 7", () => {
    const result = tripDetailsSchema.safeParse({ ...validTrip, numberOfDays: 8 })
    expect(result.success).toBe(false)
  })

  it("rejects negative budget", () => {
    const result = tripDetailsSchema.safeParse({ ...validTrip, budget: -100 })
    expect(result.success).toBe(false)
  })

  it("rejects missing starting location", () => {
    const result = tripDetailsSchema.safeParse({ ...validTrip, startingLocation: "" })
    expect(result.success).toBe(false)
  })
})
