import { describe, it, expect } from "vitest"
import { DETAILS_MARKER, parseApplicationDetails } from "@/lib/services/application-details"

// #358: the registration details kept with the application are read back into their own fields
describe("parseApplicationDetails", () => {
  it("reads every detail of a tourist spot application and gives back the applicant's own description", () => {
    const d = parseApplicationDetails(`Cool falls.\n\nGreat for families.\n\n${DETAILS_MARKER}\n` + [
      "Suggested category: Nature", "Amenities: Parking, Restroom, Cottages", "Activities: Swimming",
      "Entrance fees: Adult ₱50, Child ₱25, Senior/PWD ₱40", "Operating hours: 08:00 to 17:00",
      "Contact email: falls@example.com", "Website: https://falls.example.com", "Facebook: https://facebook.com/falls",
      "Google Maps: https://maps.google.com/?q=falls", "Safety notes: Slippery rocks.\nWear sandals.", "Travel tips: Come early.",
      "Rules & regulations: No littering.",
    ].join("\n"))
    expect(d.description).toBe("Cool falls.\n\nGreat for families.")
    expect(d).toMatchObject({
      categoryName: "Nature", amenityNames: ["Parking", "Restroom", "Cottages"], activityNames: ["Swimming"],
      adultFee: 50, childFee: 25, seniorFee: 40, openingTime: "08:00", closingTime: "17:00",
      contactEmail: "falls@example.com", website: "https://falls.example.com", facebookUrl: "https://facebook.com/falls",
      googleMapsUrl: "https://maps.google.com/?q=falls", safetyNotes: "Slippery rocks.\nWear sandals.", travelTips: "Come early.",
      rulesAndRegulations: "No littering.",
    })
  })

  it("reads a dining application's meals, tags, prices, hours and wait time", () => {
    const d = parseApplicationDetails(`Home cooking.\n\n${DETAILS_MARKER}\n` + [
      "Recommended for: Breakfast, Lunch", "Food-type / dietary tags: Seafood, Halal", "Price range (per person): ₱80 – ₱1,250",
      "Operating hours: 06:00 to —", "Average wait time: 15 minutes", "Specialties / popular dishes: Kinilaw", "Notes: Cash only",
    ].join("\n"))
    expect(d).toMatchObject({
      description: "Home cooking.", recommendedMeals: ["BREAKFAST", "LUNCH"], tagNames: ["Seafood", "Halal"],
      priceMin: 80, priceMax: 1250, openingTime: "06:00", closingTime: undefined, avgWaitMinutes: 15, specialties: "Kinilaw", notes: "Cash only",
    })
  })

  it("leaves a description without details as it is", () => {
    expect(parseApplicationDetails("Just a description.")).toMatchObject({ description: "Just a description.", amenityNames: [], recommendedMeals: [] })
  })
})
