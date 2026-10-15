import { describe, it, expect } from "vitest"

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co"
const { establishmentApplicationSchema } = await import("@/lib/validations/establishment-application.schema")

const PHOTO = "https://example.supabase.co/storage/v1/object/public/laagnaawan/uploads/a.jpg"

const baseApplicant = {
  applicantName: "Juan dela Cruz",
  applicantEmail: "juan@example.com",
  applicantPhone: "09171234567",
  businessPermitKey: "permits/abc123.pdf",
  photoUrls: [PHOTO],
}

const baseEstablishment = {
  name: "Naawan Seaside Resort",
  description: "A relaxing beachfront getaway with cottages and a view of Macajalar Bay.",
  address: "Barangay Poblacion, Naawan, Misamis Oriental",
  barangay: "Poblacion",
}

describe("establishmentApplicationSchema — DESTINATION", () => {
  it("validates a complete destination application with type-specific fields", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "DESTINATION",
      ...baseEstablishment,
      ...baseApplicant,
      categoryId: "cat_1",
      amenityIds: ["am_1", "am_2"],
      activityIds: ["act_1"],
      adultFee: 50,
      childFee: 20,
      seniorFee: 0,
      openingTime: "08:00",
      closingTime: "17:00",
      contactEmail: "info@naawanresort.ph",
      website: "https://naawanresort.ph",
      safetyNotes: "Lifeguards on duty 8am-5pm.",
    })
    expect(result.success).toBe(true)
  })

  it("rejects a destination application missing the business permit", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "DESTINATION",
      ...baseEstablishment,
      ...baseApplicant,
      businessPermitKey: "",
    })
    expect(result.success).toBe(false)
  })

  it("strips fields belonging to other establishment types", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "DESTINATION",
      ...baseEstablishment,
      ...baseApplicant,
      // Dining-only fields — should simply be ignored, not cause a failure.
      priceMin: 100,
      priceMax: 50, // would fail dining's refine if it were applied here
      recommendedMeals: ["BREAKFAST"],
    })
    expect(result.success).toBe(true)
    if (result.success && result.data.establishmentType === "DESTINATION") {
      expect((result.data as Record<string, unknown>).priceMin).toBeUndefined()
    }
  })
})

describe("establishmentApplicationSchema — DINING", () => {
  it("validates a complete dining application", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "DINING",
      ...baseEstablishment,
      ...baseApplicant,
      recommendedMeals: ["BREAKFAST", "LUNCH"],
      tagIds: ["tag_1"],
      priceMin: 100,
      priceMax: 300,
      openingTime: "06:00",
      closingTime: "20:00",
      avgWaitMinutes: 15,
      specialties: "Grilled tuna, kinilaw",
    })
    expect(result.success).toBe(true)
  })

  it("rejects when max price is below min price", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "DINING",
      ...baseEstablishment,
      ...baseApplicant,
      priceMin: 300,
      priceMax: 100,
    })
    expect(result.success).toBe(false)
  })

  it("allows an application with only one of priceMin/priceMax set", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "DINING",
      ...baseEstablishment,
      ...baseApplicant,
      priceMin: 100,
    })
    expect(result.success).toBe(true)
  })
})

describe("establishmentApplicationSchema — ACCOMMODATION", () => {
  it("validates a complete accommodation application", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "ACCOMMODATION",
      ...baseEstablishment,
      ...baseApplicant,
      accommodationType: "Resort",
      amenityIds: ["am_1"],
      contactEmail: "stay@example.com",
      facebookUrl: "https://facebook.com/example",
      googleMapsUrl: "https://maps.google.com/example",
    })
    expect(result.success).toBe(true)
  })

  it("rejects an invalid website URL", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "ACCOMMODATION",
      ...baseEstablishment,
      ...baseApplicant,
      accommodationType: "Resort",
      website: "not-a-url",
    })
    expect(result.success).toBe(false)
  })

  it("requires the accommodation type (Revision Report §18.2)", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "ACCOMMODATION",
      ...baseEstablishment,
      ...baseApplicant,
    })
    expect(result.success).toBe(false)
    if (!result.success) expect(result.error.issues[0].message).toBe("Choose the accommodation type")
  })
})

describe("establishmentApplicationSchema — shared validation", () => {
  it("rejects a short description", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "DESTINATION",
      ...baseEstablishment,
      ...baseApplicant,
      description: "Too short",
    })
    expect(result.success).toBe(false)
  })

  it("rejects an invalid applicant email", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "DESTINATION",
      ...baseEstablishment,
      ...baseApplicant,
      applicantEmail: "not-an-email",
    })
    expect(result.success).toBe(false)
  })

  it("rejects an unknown establishment type", () => {
    const result = establishmentApplicationSchema.safeParse({
      establishmentType: "SOMETHING_ELSE",
      ...baseEstablishment,
      ...baseApplicant,
    })
    expect(result.success).toBe(false)
  })
})

describe("establishmentApplicationSchema — photos", () => {
  const app = {
    establishmentType: "ACCOMMODATION" as const,
    accommodationType: "Inn",
    ...baseApplicant,
    ...baseEstablishment,
  }

  it("requires at least one establishment photo", () => {
    const r = establishmentApplicationSchema.safeParse({ ...app, photoUrls: [] })
    expect(r.success).toBe(false)
    if (!r.success) expect(r.error.issues[0].message).toBe("Upload at least one photo of your establishment")
  })

  it("rejects photo URLs that weren't uploaded to our storage", () => {
    const r = establishmentApplicationSchema.safeParse({ ...app, photoUrls: ["https://evil.example.com/x.jpg"] })
    expect(r.success).toBe(false)
  })

  it("keeps menu photos for dining only", () => {
    const dining = establishmentApplicationSchema.safeParse({
      ...app,
      establishmentType: "DINING",
      menuPhotoUrls: [PHOTO],
    })
    expect(dining.success && "menuPhotoUrls" in dining.data && dining.data.menuPhotoUrls).toEqual([PHOTO])
    const acc = establishmentApplicationSchema.safeParse({ ...app, menuPhotoUrls: [PHOTO] })
    expect(acc.success && "menuPhotoUrls" in acc.data).toBe(false)
  })
})
