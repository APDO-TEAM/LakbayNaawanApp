import { describe, it, expect } from "vitest"
import {
  ACTIVITY_DURATION_MINUTES,
  accommodationNights,
  allStops,
  applyActivitySelection,
  buildDayTimeline,
  buildTimeline,
  computeTimelineTotals,
  lunchAfterStopIndex,
  mergeSavedDay,
  snapshotAccommodation,
  snapshotMeals,
  stopsOfDay,
} from "@/lib/services/itinerary-timeline"
import type {
  AccommodationRecommendation,
  ActivityRecommendation,
  DiningRecommendation,
  GeneratedStop,
  MealType,
} from "@/lib/services/itinerary.service"

const BASE = 120 // BALANCED pace visit length

function activity(id: string, price: number | null): ActivityRecommendation {
  return {
    dayNumber: 1, id, name: `Activity ${id}`, slug: id, description: null,
    coverImage: null, price, scheduleInfo: null, spotId: "s", spotName: "Spot",
  }
}

function stop(id: string, opts: Partial<GeneratedStop> = {}): GeneratedStop {
  return {
    spot: {
      id, name: `Spot ${id}`, slug: id, shortDesc: "", coverImage: null, address: "", barangay: null,
      lat: 8.4, lng: 124.3, adultFee: null, childFee: null, seniorFee: null, entryFee: null,
      openingTime: null, closingTime: null, safetyNotes: null, travelTips: null, category: null, activities: [],
    },
    dayNumber: 1,
    order: 1,
    estimatedArrivalTime: "",
    estimatedDurationMinutes: BASE,
    entranceCost: 100,
    adultFeeApplied: 50,
    childFeeApplied: 50,
    seniorFeeApplied: 50,
    transportCostFromPrevious: 20,
    transportFromLabel: "Start",
    distanceFromPreviousKm: 1.5,
    notes: null,
    availableCottages: [],
    availableActivities: [activity("a1", 100), activity("a2", null), activity("a3", 50)],
    selectedActivityIds: [],
    activityCost: 0,
    ...opts,
  }
}

function dining(meal: MealType, cost: number, id = `${meal}-1`): DiningRecommendation {
  return {
    dayNumber: 0, meal, name: `${meal} Place`, cuisine: "Filipino", description: "", bestTime: "",
    priceRange: "", estimatedCostPerPerson: cost, coverImage: null, menuImage: null, address: null,
    tags: [], diningId: id,
  }
}

function hotel(id: string, price: number): AccommodationRecommendation {
  return {
    id, name: `Hotel ${id}`, slug: id, shortDesc: "", coverImage: null, address: "", roomTypeName: "Standard",
    pricePerNight: price, numberOfNights: 1, totalCost: price, amenities: [],
  }
}

const allMeals = () => ({ Breakfast: dining("Breakfast", 80), Lunch: dining("Lunch", 150), Dinner: dining("Dinner", 200) })

describe("lunchAfterStopIndex", () => {
  it("places lunch after the mid-day stop", () => {
    expect([1, 2, 3, 4].map(lunchAfterStopIndex)).toEqual([0, 0, 1, 1])
  })
})

describe("applyActivitySelection", () => {
  it("prices selected activities per person x group and adds a fixed duration each", () => {
    const s = applyActivitySelection(stop("x"), ["a1", "a2"], 3, BASE)
    expect(s.selectedActivityIds).toEqual(["a1", "a2"])
    expect(s.activityCost).toBe(300) // 100 x 3 travelers + free activity
    expect(s.estimatedDurationMinutes).toBe(BASE + 2 * ACTIVITY_DURATION_MINUTES)
  })

  it("drops ids that aren't this stop's candidates and de-duplicates", () => {
    const s = applyActivitySelection(stop("x"), ["a3", "a3", "not-here"], 2, BASE)
    expect(s.selectedActivityIds).toEqual(["a3"])
    expect(s.activityCost).toBe(100)
    expect(s.estimatedDurationMinutes).toBe(BASE + ACTIVITY_DURATION_MINUTES)
  })

  it("resets to the base duration when everything is unchecked", () => {
    const selected = applyActivitySelection(stop("x"), ["a1"], 1, BASE)
    const cleared = applyActivitySelection(selected, [], 1, BASE)
    expect(cleared.activityCost).toBe(0)
    expect(cleared.estimatedDurationMinutes).toBe(BASE)
  })
})

describe("buildDayTimeline", () => {
  it("interleaves checkout, meals, stops and check-in in order with cascading times", () => {
    const day = buildDayTimeline({
      dayNumber: 2,
      stops: [stop("s1"), stop("s2"), stop("s3")],
      meals: allMeals(),
      checkout: hotel("h1", 1000),
      checkin: hotel("h1", 1000),
    })

    expect(day.timeline.map((e) => (e.type === "MEAL" ? `MEAL:${e.meal}` : e.type))).toEqual([
      "ACCOMMODATION_CHECKOUT",
      "MEAL:Breakfast",
      "STOP",
      "STOP",
      "MEAL:Lunch",
      "STOP",
      "MEAL:Dinner",
      "ACCOMMODATION_CHECKIN",
    ])
    expect(day.timeline.map((e) => e.order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(day.timeline.map((e) => (e.type === "STOP" ? e.stop.estimatedArrivalTime : e.estimatedTime))).toEqual([
      "7:00 AM", // checkout
      "7:30 AM", // breakfast
      "8:30 AM", // stop 1
      "11:00 AM", // stop 2 (8:30 + 120 visit + 30 travel)
      "1:30 PM", // lunch after the mid-day stop
      "2:30 PM", // stop 3
      "6:00 PM", // dinner waits until 6 PM
      "7:00 PM", // check-in after dinner
    ])
    // Stops are renumbered within the day and stamped with the day.
    expect(stopsOfDay(day).map((s) => [s.dayNumber, s.order])).toEqual([[2, 1], [2, 2], [2, 3]])
    // Meals carry the day they were placed on.
    expect(day.timeline.filter((e) => e.type === "MEAL").every((e) => e.type === "MEAL" && e.dining.dayNumber === 2)).toBe(true)
  })

  it("starts the first stop no earlier than 8:00 AM when nothing precedes it", () => {
    const day = buildDayTimeline({ dayNumber: 1, stops: [stop("s1")], meals: {}, checkout: null, checkin: null })
    expect(stopsOfDay(day)[0].estimatedArrivalTime).toBe("8:00 AM")
  })

  it("pushes every later entry back when a stop gets longer (e.g. activities selected)", () => {
    const plain = buildDayTimeline({ dayNumber: 1, stops: [stop("s1"), stop("s2")], meals: allMeals(), checkout: null, checkin: null })
    const busy = buildDayTimeline({
      dayNumber: 1,
      stops: [applyActivitySelection(stop("s1"), ["a1", "a2"], 1, BASE), stop("s2")],
      meals: allMeals(),
      checkout: null,
      checkin: null,
    })
    const times = (d: typeof plain) => d.timeline.map((e) => (e.type === "STOP" ? e.stop.estimatedArrivalTime : e.estimatedTime))
    // [breakfast, stop1, lunch, stop2, dinner]
    // Leaving stop 1 at 10:30, lunch waits for its 11:00 AM floor.
    expect(times(plain)).toEqual(["7:00 AM", "8:00 AM", "11:00 AM", "12:00 PM", "6:00 PM"])
    // Two activities (+90 min) push lunch and everything after it back.
    expect(times(busy)).toEqual(["7:00 AM", "8:00 AM", "12:00 PM", "1:00 PM", "6:00 PM"])
  })

  it("keeps a time the tourist set on a stop and cascades the rest from it", () => {
    const day = buildDayTimeline({
      dayNumber: 1,
      stops: [{ ...stop("s1"), fixedArrivalTime: "09:30" }, stop("s2")],
      meals: allMeals(),
      checkout: null,
      checkin: null,
    })
    const times = day.timeline.map((e) => (e.type === "STOP" ? e.stop.estimatedArrivalTime : e.estimatedTime))
    // [breakfast, stop1 @ 9:30, lunch after leaving at 12:00, stop2, dinner]
    expect(times).toEqual(["7:00 AM", "9:30 AM", "12:00 PM", "1:00 PM", "6:00 PM"])
  })
})

describe("buildTimeline (multi-day)", () => {
  it("adds a check-in at the end of each day but the last, with the matching check-out next morning", () => {
    const nights = accommodationNights(3)
    expect(nights).toEqual([1, 2])
    const days = buildTimeline({
      numberOfDays: 3,
      stopsByDay: new Map([[1, [stop("s1")]], [2, [stop("s2")]], [3, [stop("s3")]]]),
      mealsByDay: new Map(),
      accommodationByNight: new Map([[1, hotel("h1", 1000)], [2, hotel("h2", 1500)]]),
    })
    const shape = days.map((d) => d.timeline.map((e) => e.type))
    expect(shape).toEqual([
      ["STOP", "ACCOMMODATION_CHECKIN"],
      ["ACCOMMODATION_CHECKOUT", "STOP", "ACCOMMODATION_CHECKIN"],
      ["ACCOMMODATION_CHECKOUT", "STOP"],
    ])
    const day2 = days[1].timeline
    expect(day2[0].type === "ACCOMMODATION_CHECKOUT" && day2[0].accommodation.id).toBe("h1")
    expect(day2[2].type === "ACCOMMODATION_CHECKIN" && day2[2].accommodation.id).toBe("h2")
  })

  it("keeps a single overnight night for a one-day trip that opted in", () => {
    expect(accommodationNights(1)).toEqual([1])
  })
})

describe("computeTimelineTotals", () => {
  it("derives every total and the budget status from the timeline", () => {
    const days = buildTimeline({
      numberOfDays: 2,
      stopsByDay: new Map([
        [1, [applyActivitySelection(stop("s1"), ["a1"], 2, BASE)]],
        [2, [stop("s2")]],
      ]),
      mealsByDay: new Map([[1, { Lunch: dining("Lunch", 150) }]]),
      accommodationByNight: new Map([[1, hotel("h1", 1000)]]),
    })
    const totals = computeTimelineTotals(days, 2, 2000)
    expect(totals.totalEntranceCost).toBe(200)
    expect(totals.totalTransportCost).toBe(40)
    expect(totals.totalActivityCost).toBe(200) // 100/person x 2
    expect(totals.totalMealCost).toBe(300) // 150/person x 2
    expect(totals.totalAccommodationCost).toBe(1000)
    expect(totals.confirmedCost).toBe(440)
    // Suggested meals are reported but never added to the cost or the budget check (#162)
    expect(totals.estimatedCost).toBe(1000)
    expect(totals.totalEstimatedCost).toBe(1440)
    expect(totals.totalTripDistanceKm).toBe(3)
    expect(totals.budgetStatus).toBe("WITHIN_BUDGET")
    expect(computeTimelineTotals(days, 2, 1600).budgetStatus).toBe("NEAR_LIMIT")
    expect(computeTimelineTotals(days, 2, 1400).budgetStatus).toBe("OVER_BUDGET")
    expect(computeTimelineTotals(days, 2, 0).budgetStatus).toBe("WITHIN_BUDGET") // no budget set
    expect(allStops(days)).toHaveLength(2)
  })
})

describe("saved timeline snapshot", () => {
  it("round-trips: re-merging saved stops with the meal/stay snapshot reproduces the day's order", () => {
    const days = buildTimeline({
      numberOfDays: 2,
      stopsByDay: new Map([[1, [stop("a"), stop("b"), stop("c")]], [2, [stop("d"), stop("e")]]]),
      mealsByDay: new Map([[1, allMeals()], [2, allMeals()]]),
      accommodationByNight: new Map([[1, hotel("h1", 900)]]),
    })
    const meals = snapshotMeals(days, 2)
    const stays = snapshotAccommodation(days)
    expect(meals[0]).toMatchObject({ dayNumber: 1, meal: "Breakfast", cost: 160, diningId: "Breakfast-1" })
    expect(stays).toEqual([{ afterDayNumber: 1, name: "Hotel h1", roomTypeName: "Standard", cost: 900, accommodationId: "h1" }])

    for (const day of days) {
      const savedStops = stopsOfDay(day).map((s) => s.spot.id)
      const merged = mergeSavedDay(day.dayNumber, savedStops, meals, stays)
      const label = (t: string, extra: string) => `${t}:${extra}`
      expect(
        merged.map((m) =>
          m.type === "STOP" ? label("STOP", m.stop) : m.type === "MEAL" ? label("MEAL", m.meal.meal) : label(m.type, m.accommodation.name)
        )
      ).toEqual(
        day.timeline.map((e) =>
          e.type === "STOP" ? label("STOP", e.stop.spot.id) : e.type === "MEAL" ? label("MEAL", e.meal) : label(e.type, e.accommodation.name)
        )
      )
    }
  })

  it("renders stops-only for itineraries saved without a snapshot", () => {
    expect(mergeSavedDay(1, ["x", "y"], [], []).map((m) => m.type)).toEqual(["STOP", "STOP"])
  })
})
