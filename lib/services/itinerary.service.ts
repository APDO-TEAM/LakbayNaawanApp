import { prisma } from "@/lib/db/prisma"
import type { GenerateItineraryInput, SaveItineraryInput, RecalculateItineraryInput } from "@/lib/validations/itinerary.schema"
import type { BudgetStatus, ItineraryTheme, TransportType, FeeScheduleDayType } from "@prisma/client"
import { GoogleGenAI } from "@google/genai"
import { resolveEffectiveSchedule } from "@/lib/services/fee-schedule.service"

// ─── Types ───────────────────────────────────────────────────────────────────

export interface ItinerarySpot {
  id: string
  name: string
  slug: string
  shortDesc: string
  coverImage: string | null
  address: string
  barangay: string | null
  lat: number
  lng: number
  adultFee: number | null
  childFee: number | null
  seniorFee: number | null
  entryFee: number | null
  openingTime: string | null
  closingTime: string | null
  safetyNotes: string | null
  travelTips: string | null
  category: { id: string; name: string; color: string; icon: string | null } | null
  activities: { id: string; name: string }[]
}

export interface CottageOption {
  id: string
  label: string
  description: string | null
  ratePerDay: number
}

export interface GeneratedStop {
  spot: ItinerarySpot
  dayNumber: number
  order: number
  estimatedArrivalTime: string
  estimatedDurationMinutes: number
  entranceCost: number
  // The per-traveler-type rates actually applied (from the spot's active
  // Entrance Fee Schedule, or the legacy flat fee as a fallback) — exposed so
  // the UI can show the "2 Adults x P100 + 1 Senior x P80" breakdown instead
  // of just the total.
  adultFeeApplied: number
  childFeeApplied: number
  seniorFeeApplied: number
  transportCostFromPrevious: number
  transportFromLabel: string
  distanceFromPreviousKm: number | null
  notes: string | null
  availableCottages: CottageOption[]
}

export interface DiningRecommendation {
  dayNumber: number
  meal: "Breakfast" | "Lunch" | "Dinner"
  name: string
  cuisine: string
  description: string
  bestTime: string
  priceRange: string
  estimatedCostPerPerson: number
  coverImage: string | null
  menuImage: string | null
  address: string | null
  tags: string[]
  diningId?: string
  spotId?: string
  slug?: string
}

export interface ActivityRecommendation {
  dayNumber: number
  id: string
  name: string
  slug: string
  description: string | null
  coverImage: string | null
  price: number | null
  scheduleInfo: string | null
  spotId: string
  spotName: string
}

export interface AccommodationRecommendation {
  id: string
  name: string
  slug: string
  shortDesc: string
  coverImage: string | null
  address: string
  roomTypeName: string
  pricePerNight: number
  numberOfNights: number
  totalCost: number
  amenities: string[]
}

export interface GeneratedItinerary {
  theme: ItineraryTheme
  startDate: string
  startingLocation: string
  numberOfDays: number
  groupSize: number
  adultCount: number
  childCount: number
  seniorCount: number
  pace: string
  budget: number
  hasOwnVehicle: boolean
  includeCottage: boolean
  stops: GeneratedStop[]
  includeAccommodation: boolean
  totalEntranceCost: number
  totalTransportCost: number
  totalActivityCost: number
  totalMealCost: number
  totalAccommodationCost: number
  totalEstimatedCost: number
  // Entrance fees, transport fares, and activity prices are admin/system-set
  // exact values, so they're treated as confirmed; meals, accommodation, and
  // the flat "other expenses" are averages/heuristics the traveler's actual
  // spending may vary from.
  confirmedCost: number
  estimatedCost: number
  totalTripDistanceKm: number
  otherExpenses: { parking: number; souvenirs: number; contingency: number; total: number }
  budgetStatus: BudgetStatus
  generationNotes: string[]
  recommendedDining: DiningRecommendation[]
  recommendedAccommodation: AccommodationRecommendation | null
  recommendedActivities: ActivityRecommendation[]
}

// The fixed slug of the seeded "Naawan Bus Terminal" TouristSpot row — kept in
// DRAFT status so it's excluded from every published-spot query automatically,
// while still being a real spot record usable as a Transport Route endpoint.
export const NAAWAN_BUS_TERMINAL_SLUG = "naawan-bus-terminal"

// ─── Theme-to-category/activity mapping ──────────────────────────────────────

const THEME_CATEGORY_SLUGS: Record<string, string[]> = {
  COMPLETE_CIRCUIT: [],
  NATURE_WATERFALLS: ["nature", "beach"],
  MOUNTAIN_ADVENTURE: ["mountain", "adventure", "nature"],
  RELAXATION_WELLNESS: ["beach", "nature"],
  FOOD_LOCAL: ["cultural", "food"],
  FAMILY_FRIENDLY: ["beach", "nature", "cultural", "heritage"],
  BUDGET_FRIENDLY: [],
}

const THEME_ACTIVITY_NAMES: Record<string, string[]> = {
  NATURE_WATERFALLS: ["swimming", "bird watching", "photography"],
  MOUNTAIN_ADVENTURE: ["hiking", "sightseeing", "photography", "camping"],
  RELAXATION_WELLNESS: ["swimming", "sightseeing"],
  FOOD_LOCAL: ["food trip", "photography"],
  FAMILY_FRIENDLY: ["swimming", "sightseeing", "photography"],
  BUDGET_FRIENDLY: [],
  COMPLETE_CIRCUIT: [],
}

// ─── Helper: haversine distance (km) ─────────────────────────────────────────

function haversineKm(
  lat1: number, lng1: number,
  lat2: number, lng2: number
): number {
  const R = 6371
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

// ─── Helper: estimate transport cost ─────────────────────────────────────────

// Only used for the very first leg (starting location -> first stop), since
// the tourist's starting point is a free map pick, not a registered spot —
// there's no route to look up. Every other leg (spot -> spot) must come from
// a registered TransportRoute; see resolveLegTransport() below.
function estimateStartingLegCost(
  fromLat: number | null,
  fromLng: number | null,
  toLat: number,
  toLng: number,
  preferredTransport: TransportType | null,
  notes: string[]
): { cost: number; distanceKm: number | null } {
  let distanceKm: number | null = null

  if (fromLat !== null && fromLng !== null) {
    distanceKm = Math.round(haversineKm(fromLat, fromLng, toLat, toLng) * 10) / 10
  }

  if (distanceKm !== null) {
    const ratePerKm = preferredTransport === "HABAL_HABAL" ? 12 : preferredTransport === "VAN" ? 8 : 10
    const estimated = Math.max(20, distanceKm * ratePerKm)
    notes.push(`Starting leg transport estimated at ₱${ratePerKm}/km (your starting point isn't a registered destination).`)
    return { cost: Math.round(estimated * 100) / 100, distanceKm }
  }

  notes.push("Starting leg transport cost unavailable.")
  return { cost: 0, distanceKm: null }
}

// Between two registered destinations, transportation must come from an
// admin-registered TransportRoute — never guessed by distance. Routes are
// treated as undirected (A->B fare applies to B->A too), matching how a
// real tricycle/habal-habal fare board works, so admins don't have to
// register every pair twice.
function resolveLegTransport(
  fromSpotId: string,
  toSpotId: string,
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  preferredTransport: TransportType | null,
  routesByPair: Map<string, { fare: number; transportType: TransportType }[]>,
  fromName: string,
  toName: string,
  notes: string[]
): { cost: number; distanceKm: number | null } {
  const distanceKm = Math.round(haversineKm(fromLat, fromLng, toLat, toLng) * 10) / 10
  const key = [fromSpotId, toSpotId].sort().join("|")
  const candidates = routesByPair.get(key)

  if (candidates && candidates.length > 0) {
    const preferred = preferredTransport
      ? candidates.find((r) => r.transportType === preferredTransport)
      : undefined
    const chosen = preferred ?? candidates[0]
    return { cost: chosen.fare, distanceKm }
  }

  notes.push(`No registered transportation fare from "${fromName}" to "${toName}" — this leg is not included in the cost estimate.`)
  return { cost: 0, distanceKm }
}

// ─── Helper: resolve entrance fee per traveler type ──────────────────────────

interface EntranceSchedule {
  dayType: FeeScheduleDayType
  startTime: string | null
  endTime: string | null
  isActive: boolean
  adultFee: number
  childFee: number
  seniorFee: number
}

// Entrance fees must come from the admin's "Entrance Fee Schedule" tool (the
// same one the public spot page reads) whenever one is configured — not the
// legacy flat adultFee/childFee/seniorFee columns on TouristSpot, which are
// only a fallback for spots that haven't set up a schedule. Using the wrong
// source here was why registered fee changes didn't show up in generated
// itineraries, and why the "same spot, different fee" reports kept recurring:
// the schedule is genuinely time-of-day/day-of-week aware by design (e.g. a
// Weekend Rate), so it must be resolved once per generation and reused —
// never re-resolved per read — for a stable result across one itinerary.
function resolveEntranceFees(
  spot: Pick<ItinerarySpot, "adultFee" | "childFee" | "seniorFee" | "entryFee">,
  schedules: EntranceSchedule[] | undefined,
  now: Date
): { adultFeeVal: number; childFeeVal: number; seniorFeeVal: number } {
  const active = schedules?.length ? resolveEffectiveSchedule(schedules, now) : null
  if (active) {
    return { adultFeeVal: active.adultFee, childFeeVal: active.childFee, seniorFeeVal: active.seniorFee }
  }
  // A spot with schedule rows has opted into the schedule system — if none of
  // them cover this exact moment (e.g. a Regular Rate of 8AM-5PM and a Night
  // Rate of 6PM-9PM leave a gap outside both), fall back to the lowest active
  // schedule rate rather than the ancient flat entryFee column, which the
  // admin may not have touched in months. Mirrors getStartingAdultFee()'s
  // "lowest active rate" convention already used on the public spot page.
  const activeSchedules = schedules?.filter((s) => s.isActive) ?? []
  if (activeSchedules.length > 0) {
    const cheapest = activeSchedules.reduce((min, s) => (s.adultFee < min.adultFee ? s : min))
    return { adultFeeVal: cheapest.adultFee, childFeeVal: cheapest.childFee, seniorFeeVal: cheapest.seniorFee }
  }
  const adultFeeVal = spot.adultFee ?? spot.entryFee ?? 0
  const childFeeVal = spot.childFee ?? adultFeeVal
  const seniorFeeVal = spot.seniorFee ?? adultFeeVal
  return { adultFeeVal, childFeeVal, seniorFeeVal }
}

// A spot with no configured hours is treated as always open. Overnight
// windows (e.g. 18:00-02:00) are supported the same way the fee schedule
// resolver handles them.
// TouristSpot.openingTime/closingTime is a free-text column: the admin form's
// TimePicker writes 24-hour "HH:MM", but older/seeded data can be "H:MM AM/PM"
// — this parses both. Returns null (treated as "always open") if unparseable.
function parseTimeToMinutes(t: string): number | null {
  const ampm = t.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (ampm) {
    let h = Number(ampm[1])
    const m = Number(ampm[2])
    const suffix = ampm[3].toUpperCase()
    if (suffix === "PM" && h !== 12) h += 12
    if (suffix === "AM" && h === 12) h = 0
    return h * 60 + m
  }
  const plain = t.trim().match(/^(\d{1,2}):(\d{2})$/)
  if (plain) return Number(plain[1]) * 60 + Number(plain[2])
  return null
}

function isOpenAt(spot: Pick<ItinerarySpot, "openingTime" | "closingTime">, timeStr: string): boolean {
  if (!spot.openingTime || !spot.closingTime) return true
  const now = parseTimeToMinutes(timeStr)
  const open = parseTimeToMinutes(spot.openingTime)
  const close = parseTimeToMinutes(spot.closingTime)
  if (now === null || open === null || close === null) return true
  if (close <= open) return now >= open || now < close
  return now >= open && now < close
}

// ─── Helper: arrival time strings ────────────────────────────────────────────

function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number)
  const total = h * 60 + m + minutes
  const nh = Math.floor(total / 60) % 24
  const nm = total % 60
  return `${String(nh).padStart(2, "0")}:${String(nm).padStart(2, "0")}`
}

function formatTime12(time24: string): string {
  const [h, m] = time24.split(":").map(Number)
  const suffix = h >= 12 ? "PM" : "AM"
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`
}

// ─── DB: recommend activities tied to the chosen stops ───────────────────────

// Only activities an admin has explicitly linked to one of the itinerary's own
// destinations (Activity.associatedSpotId) are recommended — the lightweight,
// unlinked Activity rows used purely as TouristSpot tags for theme filtering
// (e.g. "Swimming", "Hiking") have no associatedSpotId and are naturally
// excluded by the `in: spotIds` filter below.
async function generateActivityRecommendations(
  chosenStops: { spot: ItinerarySpot; dayNumber: number }[]
): Promise<ActivityRecommendation[]> {
  const spotIds = [...new Set(chosenStops.map((s) => s.spot.id))]
  if (spotIds.length === 0) return []

  const dayByspotId = new Map(chosenStops.map((s) => [s.spot.id, s.dayNumber]))

  const activities = await prisma.activity.findMany({
    where: { isActive: true, associatedSpotId: { in: spotIds } },
    select: {
      id: true, name: true, slug: true, description: true,
      coverImage: true, price: true, scheduleInfo: true,
      associatedSpotId: true, associatedSpot: { select: { name: true } },
    },
    orderBy: { name: "asc" },
  })

  return activities
    .filter((a): a is typeof a & { associatedSpotId: string } => a.associatedSpotId != null)
    .map((a) => ({
      dayNumber: dayByspotId.get(a.associatedSpotId)!,
      id: a.id,
      name: a.name,
      slug: a.slug,
      description: a.description,
      coverImage: a.coverImage,
      price: a.price,
      scheduleInfo: a.scheduleInfo,
      spotId: a.associatedSpotId,
      spotName: a.associatedSpot?.name ?? "",
    }))
}

// ─── AI + DB: generate dining recommendations ────────────────────────────────

// Per-day, location- and budget-aware dining suggestions (breakfast/lunch/
// dinner for EACH day, not a single set for the whole trip) — picks the
// nearest available real DiningEstablishment to that day's destinations
// when coordinates are known, falling back to featured/rating order.
async function generateDiningRecommendations(
  chosenStops: { spot: ItinerarySpot; dayNumber: number }[],
  numberOfDays: number,
  groupSize: number,
  budget: number
): Promise<DiningRecommendation[]> {
  const dayLocations = new Map<number, { lat: number; lng: number }>()
  for (let day = 1; day <= numberOfDays; day++) {
    const dayStops = chosenStops.filter((s) => s.dayNumber === day)
    if (dayStops.length > 0) {
      dayLocations.set(day, {
        lat: dayStops.reduce((sum, s) => sum + s.spot.lat, 0) / dayStops.length,
        lng: dayStops.reduce((sum, s) => sum + s.spot.lng, 0) / dayStops.length,
      })
    }
  }

  const budgetPerMeal = Math.round((budget / numberOfDays / groupSize) * 0.33)

  // 1. Pull real dining establishments from the DiningEstablishment table
  const realDining = await prisma.diningEstablishment.findMany({
    where: { availability: "AVAILABLE" },
    select: {
      id: true, name: true, slug: true, shortDesc: true, address: true,
      recommendedMeals: true, priceMin: true, priceMax: true, coverImage: true,
      lat: true, lng: true,
      tags: { select: { name: true } },
      images: { where: { imageType: "MENU" }, select: { url: true }, take: 1 },
    },
    orderBy: [{ featured: "desc" }, { rating: "desc" }],
  })
  type RealDining = (typeof realDining)[number]

  const bySlot: Record<"Breakfast" | "Lunch" | "Dinner", RealDining[]> = {
    Breakfast: realDining.filter((d) => d.recommendedMeals.includes("BREAKFAST")),
    Lunch: realDining.filter((d) => d.recommendedMeals.includes("LUNCH")),
    Dinner: realDining.filter((d) => d.recommendedMeals.includes("DINNER")),
  }

  function toRecommendation(d: RealDining, dayNumber: number, meal: "Breakfast" | "Lunch" | "Dinner"): DiningRecommendation {
    const bestTime = meal === "Breakfast" ? "7:00 AM" : meal === "Lunch" ? "12:00 PM" : "6:30 PM"
    const avgCost =
      d.priceMin != null && d.priceMax != null
        ? Math.round((d.priceMin + d.priceMax) / 2)
        : budgetPerMeal
    return {
      dayNumber,
      meal,
      name: d.name,
      cuisine: d.tags.map((t) => t.name).join(", ") || "Filipino Local",
      description: d.shortDesc,
      bestTime,
      priceRange: d.priceMin != null && d.priceMax != null ? `₱${d.priceMin}-${d.priceMax}` : "Varies",
      estimatedCostPerPerson: avgCost,
      coverImage: d.coverImage,
      menuImage: d.images[0]?.url ?? null,
      address: d.address,
      tags: d.tags.map((t) => t.name),
      diningId: d.id,
      spotId: d.id,
      slug: d.slug,
    }
  }

  // If we have enough real records, skip Gemini entirely
  if (bySlot.Breakfast.length > 0 && bySlot.Lunch.length > 0 && bySlot.Dinner.length > 0) {
    const usedIds = new Set<string>()
    const pickForDaySlot = (day: number, slot: "Breakfast" | "Lunch" | "Dinner") => {
      const loc = dayLocations.get(day)
      const sorted = [...bySlot[slot]].sort((a, b) => {
        const aUsed = usedIds.has(a.id) ? 1 : 0
        const bUsed = usedIds.has(b.id) ? 1 : 0
        if (aUsed !== bUsed) return aUsed - bUsed
        if (loc && a.lat != null && a.lng != null && b.lat != null && b.lng != null) {
          return haversineKm(loc.lat, loc.lng, a.lat, a.lng) - haversineKm(loc.lat, loc.lng, b.lat, b.lng)
        }
        return 0
      })
      const chosen = sorted[0]!
      usedIds.add(chosen.id)
      return chosen
    }

    const recommendations: DiningRecommendation[] = []
    for (let day = 1; day <= numberOfDays; day++) {
      for (const meal of ["Breakfast", "Lunch", "Dinner"] as const) {
        recommendations.push(toRecommendation(pickForDaySlot(day, meal), day, meal))
      }
    }
    return recommendations
  }

  // 3. Fallback: try to get food-tagged tourist spots from DB
  const dbSpots = await prisma.touristSpot.findMany({
    where: {
      status: "PUBLISHED",
      OR: [
        { category: { slug: { in: ["food", "dining", "restaurant", "cafe"] } } },
        { activities: { some: { name: { contains: "food", mode: "insensitive" } } } },
      ],
    },
    select: {
      id: true, name: true, slug: true, shortDesc: true, adultFee: true, entryFee: true,
      category: { select: { name: true } },
    },
    take: 6,
    orderBy: { visitCount: "desc" },
  })

  // 4. Try Gemini for rich descriptions
  const apiKey = process.env.GEMINI_API_KEY
  if (apiKey) {
    const ai = new GoogleGenAI({ apiKey })
    const spotContext = dbSpots.length > 0
      ? `Real local spots available: ${dbSpots.map(s => s.name).join(", ")}.`
      : "No specific spots on record — suggest authentic Naawan/Misamis Oriental dining."

    const prompt = `You are a local food guide for Naawan, Misamis Oriental, Philippines.

Generate 3 dining recommendations (Breakfast, Lunch, Dinner) for tourists visiting Naawan.
${spotContext}
Budget context: ~₱${budgetPerMeal}/person per meal.

Respond ONLY with a JSON array of exactly 3 objects. No markdown, no explanation.
Each object must have:
- meal: "Breakfast" | "Lunch" | "Dinner"
- name: restaurant/place name (use real spots if listed, otherwise suggest authentic local names)
- cuisine: cuisine type (e.g. "Filipino Breakfast", "Filipino Grilled", "Local Delicacies")
- description: 1 sentence describing the food experience (max 15 words)
- bestTime: time string e.g. "7:30 AM"
- priceRange: e.g. "₱80-150"`

    try {
      const response = await ai.models.generateContent({ model: "gemini-2.5-flash", contents: prompt })
      const text = response.text?.trim() ?? ""
      const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim()
      const parsed = JSON.parse(cleaned) as Array<{
        meal: "Breakfast" | "Lunch" | "Dinner"
        name: string
        cuisine: string
        description: string
        bestTime: string
        priceRange: string
      }>

      // Real dining data wasn't complete enough for every day, so these
      // AI/hardcoded suggestions are generic rather than location-specific —
      // applied once (day 1) instead of repeated identically across days.
      return parsed.map((d) => {
        const dbMatch = dbSpots.find(s => s.name.toLowerCase().includes(d.name.toLowerCase().split(" ")[0]))
        return {
          dayNumber: 1,
          meal: d.meal,
          name: d.name,
          cuisine: d.cuisine,
          description: d.description,
          bestTime: d.bestTime,
          priceRange: d.priceRange,
          estimatedCostPerPerson: budgetPerMeal,
          coverImage: null,
          menuImage: null,
          address: null,
          tags: [],
          spotId: dbMatch?.id,
          slug: dbMatch?.slug,
        }
      })
    } catch {
      // fall through to hardcoded fallback
    }
  }

  // 3. Hardcoded fallback — real Naawan dining context
  return [
    {
      dayNumber: 1,
      meal: "Breakfast",
      name: "Local Carinderia",
      cuisine: "Filipino Breakfast",
      description: "Start your day with silog meals and fresh brewed coffee.",
      bestTime: "7:00 AM",
      priceRange: `₱${Math.round(budgetPerMeal * 0.5)}-${budgetPerMeal}`,
      estimatedCostPerPerson: Math.round(budgetPerMeal * 0.75),
      coverImage: null,
      menuImage: null,
      address: null,
      tags: [],
    },
    {
      dayNumber: 1,
      meal: "Lunch",
      name: "Naawan Public Market",
      cuisine: "Filipino Local",
      description: "Fresh seafood from Macajalar Bay — grilled fish and kinilaw.",
      bestTime: "12:00 PM",
      priceRange: `₱${budgetPerMeal}-${Math.round(budgetPerMeal * 1.5)}`,
      estimatedCostPerPerson: Math.round(budgetPerMeal * 1.25),
      coverImage: null,
      menuImage: null,
      address: null,
      tags: [],
    },
    {
      dayNumber: 1,
      meal: "Dinner",
      name: "Seaside Grill",
      cuisine: "Filipino Grilled",
      description: "End the day with BBQ and fresh catch along the bay.",
      bestTime: "6:30 PM",
      priceRange: `₱${Math.round(budgetPerMeal * 1.2)}-${Math.round(budgetPerMeal * 2)}`,
      estimatedCostPerPerson: Math.round(budgetPerMeal * 1.6),
      coverImage: null,
      menuImage: null,
      address: null,
      tags: [],
    },
  ]
}

// ─── DB: select an accommodation recommendation for overnight trips ──────────

// Only called when the tourist explicitly opts into an overnight stay
// (input.includeAccommodation) — day trips never get a lodging suggestion or
// its cost folded into the budget, per the capstone requirement that
// accommodation must be opt-in, not inferred from trip length alone.
async function selectAccommodationRecommendation(
  budget: number,
  groupSize: number,
  numberOfNights: number
): Promise<AccommodationRecommendation | null> {
  if (numberOfNights <= 0) return null

  const accommodations = await prisma.accommodation.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true, name: true, slug: true, shortDesc: true, coverImage: true, address: true,
      amenities: { select: { name: true } },
      roomTypes: {
        where: { isAvailable: true },
        select: { name: true, pricePerNight: true, capacity: true },
        orderBy: { pricePerNight: "asc" },
      },
    },
    orderBy: [{ featured: "desc" }, { rating: "desc" }],
  })

  type AccWithRooms = (typeof accommodations)[number]
  type RoomType = AccWithRooms["roomTypes"][number]
  const candidates: { acc: AccWithRooms; room: RoomType }[] = []
  for (const acc of accommodations) {
    for (const room of acc.roomTypes) {
      candidates.push({ acc, room })
    }
  }
  if (candidates.length === 0) return null

  // Prefer rooms that fit the whole group in one booking; fall back to any
  // room type if none of the available ones are large enough.
  const fitting = candidates.filter((c) => c.room.capacity >= groupSize)
  const pool = fitting.length > 0 ? fitting : candidates
  pool.sort((a, b) => a.room.pricePerNight - b.room.pricePerNight)

  // Reserve roughly 40% of the trip budget for lodging as a heuristic — pick
  // the cheapest option that fits within it, or just the cheapest overall.
  const lodgingBudgetHint = budget * 0.4
  const withinHint = pool.find((c) => c.room.pricePerNight * numberOfNights <= lodgingBudgetHint)
  const chosen = withinHint ?? pool[0]!

  return {
    id: chosen.acc.id,
    name: chosen.acc.name,
    slug: chosen.acc.slug,
    shortDesc: chosen.acc.shortDesc,
    coverImage: chosen.acc.coverImage,
    address: chosen.acc.address,
    roomTypeName: chosen.room.name,
    pricePerNight: chosen.room.pricePerNight,
    numberOfNights,
    totalCost: Math.round(chosen.room.pricePerNight * numberOfNights * 100) / 100,
    amenities: chosen.acc.amenities.map((a) => a.name),
  }
}

// ─── AI: generate personalized notes per stop ────────────────────────────────

async function generateAINotes(
  stops: ItinerarySpot[],
  theme: string,
  groupSize: number,
  pace: string
): Promise<Record<string, string>> {
  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) return {}

  const ai = new GoogleGenAI({ apiKey })

  const spotSummaries = stops.map((s, i) =>
    `${i + 1}. ${s.name} (${s.category?.name ?? "Tourist Spot"}, ${s.barangay ?? "Naawan"}) — ${s.shortDesc ?? ""}`
  ).join("\n")

  const prompt = `You are a friendly local tourism guide for Naawan, Misamis Oriental, Philippines.

Generate a short, helpful travel tip (1-2 sentences max) for each tourist spot below. Tips should be practical, warm, and specific to the location — mention what to bring, best time to visit, local advice, or a highlight not to miss. Keep each tip under 30 words.

Trip context: ${groupSize} person(s), ${pace.toLowerCase()} pace, theme: ${theme.replace(/_/g, " ").toLowerCase()}.

Spots:
${spotSummaries}

Respond ONLY with a JSON object where keys are the spot names and values are the tips. No markdown, no explanation.`

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    })
    const text = response.text?.trim() ?? ""
    const cleaned = text.replace(/^```json\s*/i, "").replace(/```$/i, "").trim()
    return JSON.parse(cleaned) as Record<string, string>
  } catch {
    return {}
  }
}

// ─── Main: generate itinerary ─────────────────────────────────────────────────

export async function generateItinerary(
  input: GenerateItineraryInput
): Promise<GeneratedItinerary> {
  const notes: string[] = []
  const groupSize = input.adultCount + input.childCount + input.seniorCount

  // When cottage is enabled, reserve a placeholder amount from the usable
  // budget *before* picking destinations, instead of only checking the total
  // against the budget after the fact — the actual cottage isn't chosen until
  // after generation, so this is a heuristic reservation, not a real price.
  const COTTAGE_BUDGET_RESERVE = 500
  const effectiveBudget = input.includeCottage
    ? Math.max(0, input.budget - COTTAGE_BUDGET_RESERVE)
    : input.budget
  if (input.includeCottage) {
    notes.push(
      `₱${COTTAGE_BUDGET_RESERVE.toLocaleString()} reserved for your cottage add-on, leaving ₱${effectiveBudget.toLocaleString()} for destinations and transport.`
    )
  }

  // 1. Fetch relevant published spots
  let spots: ItinerarySpot[] = []

  // Query by category/activity. COMPLETE_CIRCUIT and BUDGET_FRIENDLY have no
  // category/activity mapping (see THEME_CATEGORY_SLUGS/THEME_ACTIVITY_NAMES
  // above), so both naturally fall through to "all published spots" below.
  if (spots.length === 0) {
    const categorySlugs = THEME_CATEGORY_SLUGS[input.theme] ?? []
    const activityNames = THEME_ACTIVITY_NAMES[input.theme] ?? []

    const rawSpots = await prisma.touristSpot.findMany({
      where: {
        status: "PUBLISHED",
        OR: [
          {
            ...(categorySlugs.length > 0 && {
              category: { slug: { in: categorySlugs } },
            }),
            ...(activityNames.length > 0 && {
              activities: {
                some: { name: { in: activityNames.map((n) => n), mode: "insensitive" } },
              },
            }),
          },
          // A spot explicitly tagged with this theme by an admin always
          // matches too, regardless of category/activity.
          { themes: { has: input.theme } },
        ],
      },
      select: {
        id: true, name: true, slug: true, shortDesc: true,
        coverImage: true, address: true, barangay: true,
        lat: true, lng: true,
        adultFee: true, childFee: true, seniorFee: true, entryFee: true,
        openingTime: true, closingTime: true,
        safetyNotes: true, travelTips: true,
        category: { select: { id: true, name: true, color: true, icon: true } },
        activities: { select: { id: true, name: true } },
        featured: true,
      },
      // `id: "asc"` is a deterministic tiebreaker — without it, Postgres doesn't
      // guarantee row order among spots tied on featured/visitCount (very common,
      // since most spots share visitCount: 0), so the same theme/day could pick a
      // different spot into the same "slot" across identical generate calls,
      // making that slot's entrance fee appear to randomly change.
      orderBy: [{ featured: "desc" }, { visitCount: "desc" }, { id: "asc" }],
    })

    spots = rawSpots as ItinerarySpot[]

    // If budget-friendly, sort by cost ascending
    if (input.theme === "BUDGET_FRIENDLY") {
      spots = [...spots].sort(
        (a, b) => (a.adultFee ?? a.entryFee ?? 0) - (b.adultFee ?? b.entryFee ?? 0)
      )
    }
  }

  if (spots.length === 0) {
    notes.push("No destinations matched your theme. Showing all available published spots.")
    const fallback = await prisma.touristSpot.findMany({
      where: { status: "PUBLISHED" },
      select: {
        id: true, name: true, slug: true, shortDesc: true,
        coverImage: true, address: true, barangay: true,
        lat: true, lng: true,
        adultFee: true, childFee: true, seniorFee: true, entryFee: true,
        openingTime: true, closingTime: true,
        safetyNotes: true, travelTips: true,
        category: { select: { id: true, name: true, color: true, icon: true } },
        activities: { select: { id: true, name: true } },
      },
      orderBy: [{ visitCount: "desc" }, { id: "asc" }],
    })
    spots = fallback as ItinerarySpot[]
  }

  // 2. Determine stops per day based on pace
  const stopsPerDay =
    input.pace === "PACKED" ? 4 : input.pace === "RELAXED" ? 2 : 3
  const maxStops = input.numberOfDays * stopsPerDay

  // Build the full candidate pool (theme-matched spots, supplemented with
  // other published spots if the theme alone doesn't have enough) — every
  // candidate stays available to the route-ordering loop below, rather than
  // pre-truncating to maxStops by DB order first. That pre-truncation used to
  // decide the itinerary's destinations before location was ever considered.
  let candidatePool = spots
  if (candidatePool.length < maxStops) {
    const usedIds = new Set(candidatePool.map((s) => s.id))
    const supplemental = await prisma.touristSpot.findMany({
      where: {
        status: "PUBLISHED",
        id: { notIn: [...usedIds] },
      },
      select: {
        id: true, name: true, slug: true, shortDesc: true,
        coverImage: true, address: true, barangay: true,
        lat: true, lng: true,
        adultFee: true, childFee: true, seniorFee: true, entryFee: true,
        openingTime: true, closingTime: true,
        safetyNotes: true, travelTips: true,
        category: { select: { id: true, name: true, color: true, icon: true } },
        activities: { select: { id: true, name: true } },
      },
      orderBy: [{ featured: "desc" }, { visitCount: "desc" }, { id: "asc" }],
    })
    candidatePool = [...candidatePool, ...(supplemental as ItinerarySpot[])]
    if (supplemental.length > 0) {
      notes.push(
        `${supplemental.length} destination${supplemental.length !== 1 ? "s" : ""} from other categories added so there's enough to choose from for your ${input.numberOfDays}-day itinerary.`
      )
    }
  }

  // 2a. Fetch each candidate's active Entrance Fee Schedule (single query,
  // grouped by spotId) — this is the authoritative source for entrance fees
  // whenever an admin has configured one; the flat adultFee/childFee/seniorFee
  // columns are only a fallback. Resolved once against a fixed "now" so a
  // single generation stays internally consistent even if the schedule is
  // time-of-day-aware (e.g. a Weekend Rate).
  const generatedAt = new Date()
  const scheduleRows = await prisma.entranceFeeSchedule.findMany({
    where: { spotId: { in: candidatePool.map((s) => s.id) }, isActive: true },
    select: { spotId: true, dayType: true, startTime: true, endTime: true, isActive: true, adultFee: true, childFee: true, seniorFee: true },
  })
  const schedulesBySpotId = new Map<string, EntranceSchedule[]>()
  for (const s of scheduleRows) {
    const list = schedulesBySpotId.get(s.spotId) ?? []
    list.push(s)
    schedulesBySpotId.set(s.spotId, list)
  }

  // 2b. Fetch cottage FareRates for all candidates (single query, grouped by spotId)
  const cottageKeywordsAll = ["cottage", "room", "hut", "kubo"]
  const allCottageRateRows = await prisma.fareRate.findMany({
    where: {
      spotId: { in: candidatePool.map((s) => s.id) },
      isActive: true,
      OR: cottageKeywordsAll.map((k) => ({ label: { contains: k, mode: "insensitive" as const } })),
    },
    select: { id: true, spotId: true, label: true, amount: true, description: true },
  })
  const cottagesBySpotId: Record<string, CottageOption[]> = {}
  for (const r of allCottageRateRows) {
    if (!cottagesBySpotId[r.spotId]) cottagesBySpotId[r.spotId] = []
    cottagesBySpotId[r.spotId].push({ id: r.id, label: r.label, description: r.description ?? null, ratePerDay: r.amount })
  }

  // 2c. Look up the Naawan Bus Terminal — the fixed, admin-registered origin
  // point tourists depart from. It's a TouristSpot row like any other (so it
  // can be a route endpoint via the normal From/To dropdown), but kept in
  // DRAFT status so it never surfaces as a selectable destination anywhere
  // published (destinations page, search, map, or the queries above). Also
  // doubles as the default starting point for route ordering when the
  // tourist didn't pin an exact starting location.
  const hubSpot = await prisma.touristSpot.findFirst({
    where: { slug: NAAWAN_BUS_TERMINAL_SLUG },
    select: { id: true, name: true, lat: true, lng: true },
  })

  // 2d. Fetch registered transport routes between all candidates, plus from
  // the terminal to each of them (single query). Routes are undirected — a
  // route registered as A->B also covers B->A — so the lookup key sorts the
  // two spot IDs.
  const candidateIds = candidatePool.map((s) => s.id)
  const routeLookupIds = hubSpot ? [...candidateIds, hubSpot.id] : candidateIds
  const routeRows = await prisma.transportRoute.findMany({
    where: {
      isActive: true,
      fromSpotId: { in: routeLookupIds },
      toSpotId: { in: routeLookupIds },
    },
    select: { fromSpotId: true, toSpotId: true, transportType: true, fare: true },
  })
  const routesByPair = new Map<string, { fare: number; transportType: TransportType }[]>()
  for (const r of routeRows) {
    const key = [r.fromSpotId, r.toSpotId].sort().join("|")
    const list = routesByPair.get(key) ?? []
    list.push({ fare: r.fare, transportType: r.transportType })
    routesByPair.set(key, list)
  }

  // 3. Build the route stop by stop — nearest-neighbor from the current
  // position, filtered by what's actually feasible (open at the estimated
  // arrival time, and affordable), rather than picking all destinations
  // first from a fixed DB order and arranging them arbitrarily. After each
  // pick, the chosen spot becomes the new "current location" for the next
  // evaluation, so the route doesn't backtrack to the original starting
  // point or jump between far-apart destinations when a closer, suitable
  // option is available.
  const dailyStartTime = "08:00"
  const stopDuration = input.pace === "PACKED" ? 90 : input.pace === "RELAXED" ? 150 : 120
  const travelBuffer = 30 // minutes between stops

  const preferredTransport = (input.preferredTransport as TransportType | undefined) ?? null
  const remaining = new Map(candidatePool.map((s) => [s.id, s]))
  const chosenStops: {
    spot: ItinerarySpot
    dayNumber: number
    order: number
    arrivalTime: string
    entrance: number
    adultFeeVal: number
    childFeeVal: number
    seniorFeeVal: number
    transportCost: number
    transportFromLabel: string
    distanceKm: number | null
  }[] = []

  // Departing from the Naawan Bus Terminal (no custom pin) means the first
  // leg can be priced from a real registered route, same as every other leg.
  // A custom pin isn't a registered TouristSpot, so its first leg has no
  // route to look up and falls back to a distance estimate instead.
  const startedFromHub = input.startingLat == null && input.startingLng == null && !!hubSpot

  let curLat = input.startingLat ?? hubSpot?.lat ?? null
  let curLng = input.startingLng ?? hubSpot?.lng ?? null
  let curSpotId: string | null = null
  let curSpotName = hubSpot?.name ?? input.startingLocation
  let runningCost = 0
  let skippedForHours = 0
  let skippedForBudget = 0

  outer: for (let day = 1; day <= input.numberOfDays; day++) {
    let dayTime = dailyStartTime
    for (let slot = 1; slot <= stopsPerDay; slot++) {
      if (chosenStops.length >= maxStops || remaining.size === 0) break outer

      // Find the nearest feasible candidate from the current position.
      let best: ItinerarySpot | null = null
      let bestDist = Infinity
      let bestEntrance = { adultFeeVal: 0, childFeeVal: 0, seniorFeeVal: 0 }
      for (const candidate of remaining.values()) {
        if (!isOpenAt(candidate, dayTime)) {
          skippedForHours++
          continue
        }
        const fees = resolveEntranceFees(candidate, schedulesBySpotId.get(candidate.id), generatedAt)
        const candidateEntrance =
          fees.adultFeeVal * input.adultCount + fees.childFeeVal * input.childCount + fees.seniorFeeVal * input.seniorCount
        if (runningCost + candidateEntrance > effectiveBudget) {
          skippedForBudget++
          continue
        }
        const dist =
          curLat != null && curLng != null
            ? haversineKm(curLat, curLng, candidate.lat, candidate.lng)
            : 0
        if (dist < bestDist || (dist === bestDist && (!best || candidate.id < best.id))) {
          bestDist = dist
          best = candidate
          bestEntrance = fees
        }
      }

      if (!best) break // nothing left fits this day's remaining time/budget — try the next day

      remaining.delete(best.id)
      runningCost += bestEntrance.adultFeeVal * input.adultCount + bestEntrance.childFeeVal * input.childCount + bestEntrance.seniorFeeVal * input.seniorCount

      let transportCost = 0
      let distanceKm: number | null = null
      const transportFromLabel = curSpotName
      if (!input.hasOwnVehicle) {
        const result = curSpotId
          ? resolveLegTransport(
              curSpotId, best.id, curLat!, curLng!, best.lat, best.lng,
              preferredTransport, routesByPair, curSpotName, best.name, notes
            )
          : startedFromHub && hubSpot
            ? resolveLegTransport(
                hubSpot.id, best.id, hubSpot.lat, hubSpot.lng, best.lat, best.lng,
                preferredTransport, routesByPair, hubSpot.name, best.name, notes
              )
            : estimateStartingLegCost(curLat, curLng, best.lat, best.lng, preferredTransport, notes)
        transportCost = result.cost
        distanceKm = result.distanceKm
      } else {
        distanceKm = curLat !== null && curLng !== null
          ? Math.round(haversineKm(curLat, curLng, best.lat, best.lng) * 10) / 10
          : null
      }
      runningCost += transportCost

      chosenStops.push({
        spot: best,
        dayNumber: day,
        order: slot,
        arrivalTime: dayTime,
        entrance: bestEntrance.adultFeeVal * input.adultCount + bestEntrance.childFeeVal * input.childCount + bestEntrance.seniorFeeVal * input.seniorCount,
        adultFeeVal: bestEntrance.adultFeeVal,
        childFeeVal: bestEntrance.childFeeVal,
        seniorFeeVal: bestEntrance.seniorFeeVal,
        transportCost,
        transportFromLabel,
        distanceKm,
      })

      dayTime = addMinutes(dayTime, stopDuration + travelBuffer)
      curLat = best.lat
      curLng = best.lng
      curSpotId = best.id
      curSpotName = best.name
    }
  }

  if (chosenStops.length < maxStops && remaining.size > 0) {
    if (skippedForHours > skippedForBudget) {
      notes.push(`Some nearby destinations were skipped because they'd be closed at the estimated arrival time.`)
    } else if (skippedForBudget > 0) {
      notes.push(`Some nearby destinations were skipped because they no longer fit your budget.`)
    }
  }

  // 4. Generate AI tips for the final chosen stops
  const aiNotes = await generateAINotes(chosenStops.map((s) => s.spot), input.theme, groupSize, input.pace)

  const generatedStops: GeneratedStop[] = []
  let totalEntranceCost = 0
  let totalTransportCost = 0

  for (const cs of chosenStops) {
    totalEntranceCost += cs.entrance
    totalTransportCost += cs.transportCost
    generatedStops.push({
      spot: cs.spot,
      dayNumber: cs.dayNumber,
      order: cs.order,
      estimatedArrivalTime: formatTime12(cs.arrivalTime),
      estimatedDurationMinutes: stopDuration,
      entranceCost: cs.entrance,
      adultFeeApplied: cs.adultFeeVal,
      childFeeApplied: cs.childFeeVal,
      seniorFeeApplied: cs.seniorFeeVal,
      transportCostFromPrevious: cs.transportCost,
      transportFromLabel: cs.transportFromLabel,
      distanceFromPreviousKm: cs.distanceKm,
      notes: aiNotes[cs.spot.name] ?? cs.spot.travelTips ?? null,
      availableCottages: cottagesBySpotId[cs.spot.id] ?? [],
    })
  }

  const selectedSpots = chosenStops.map((s) => s.spot)

  // 4b. Activity recommendations — admin-linked activities for the chosen stops.
  const recommendedActivities = await generateActivityRecommendations(
    chosenStops.map((s) => ({ spot: s.spot, dayNumber: s.dayNumber }))
  )
  const totalActivityCost = recommendedActivities.reduce(
    (sum, a) => sum + (a.price ?? 0) * groupSize,
    0
  )

  // 5. Dining recommendations — per-day, location- and budget-aware. Unlike
  // the old single-set-per-trip version, the estimated cost now DOES count
  // toward the budget (7.4 requires all cost types to be included); it's
  // still an estimate (average menu price), not a confirmed charge.
  const recommendedDining = input.includeMeals
    ? await generateDiningRecommendations(
        chosenStops.map((s) => ({ spot: s.spot, dayNumber: s.dayNumber })),
        input.numberOfDays,
        groupSize,
        input.budget
      )
    : []
  const totalMealCost = recommendedDining.reduce(
    (sum, d) => sum + d.estimatedCostPerPerson * groupSize,
    0
  )

  // 5b. Accommodation recommendation — opt-in only (input.includeAccommodation).
  // Nights default to (days - 1) for a standard multi-day trip, or 1 night
  // for a single-day trip that still wants an overnight stay.
  const numberOfNights = Math.max(1, input.numberOfDays - 1)
  const recommendedAccommodation = input.includeAccommodation
    ? await selectAccommodationRecommendation(input.budget, groupSize, numberOfNights)
    : null
  const totalAccommodationCost = recommendedAccommodation?.totalCost ?? 0
  if (input.includeAccommodation && !recommendedAccommodation) {
    notes.push("No published accommodation currently fits — accommodation cost was not added to your budget.")
  }

  // Total trip distance
  const totalTripDistanceKm = Math.round(
    generatedStops.reduce((sum, s) => sum + (s.distanceFromPreviousKm ?? 0), 0) * 10
  ) / 10

  if (input.hasOwnVehicle) {
    notes.push("Transport costs excluded — tourist has own vehicle.")
  }

  // 6. Total and budget status — cottage is user-selected client-side, not
  // pre-included. Entrance fees, transport fares, and activity prices are
  // confirmed (official schedules/routes/admin-set prices); meals and
  // accommodation are estimates.
  const confirmedCost = totalEntranceCost + totalTransportCost + totalActivityCost
  const estimatedCost = totalMealCost + totalAccommodationCost
  const totalEstimatedCost = confirmedCost + estimatedCost
  const budgetRatio = totalEstimatedCost / input.budget
  const budgetStatus: BudgetStatus =
    budgetRatio > 1 ? "OVER_BUDGET" : budgetRatio > 0.85 ? "NEAR_LIMIT" : "WITHIN_BUDGET"

  if (budgetStatus === "OVER_BUDGET") {
    notes.push(
      `Total estimated cost (₱${totalEstimatedCost.toLocaleString()}) exceeds your budget of ₱${input.budget.toLocaleString()}.`
    )
  }

  if (selectedSpots.length < Math.min(maxStops, candidatePool.length)) {
    notes.push(`Fit ${selectedSpots.length} of your planned ${Math.min(maxStops, candidatePool.length)} destinations based on distance, opening hours, and budget.`)
  } else if (selectedSpots.length < candidatePool.length) {
    notes.push(`Showing ${selectedSpots.length} of ${candidatePool.length} available destinations based on your pace and days.`)
  }

  const otherExpenses = {
    parking: 100,
    souvenirs: 120,
    contingency: 100,
    total: 320,
  }

  return {
    theme: input.theme as ItineraryTheme,
    startDate: input.startDate,
    startingLocation: input.startingLocation,
    numberOfDays: input.numberOfDays,
    groupSize,
    adultCount: input.adultCount,
    childCount: input.childCount,
    seniorCount: input.seniorCount,
    pace: input.pace,
    budget: input.budget,
    hasOwnVehicle: input.hasOwnVehicle,
    includeCottage: input.includeCottage ?? false,
    includeAccommodation: input.includeAccommodation ?? false,
    stops: generatedStops,
    totalEntranceCost: Math.round(totalEntranceCost * 100) / 100,
    totalTransportCost: Math.round(totalTransportCost * 100) / 100,
    totalActivityCost: Math.round(totalActivityCost * 100) / 100,
    totalMealCost: Math.round(totalMealCost * 100) / 100,
    totalAccommodationCost: Math.round(totalAccommodationCost * 100) / 100,
    totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
    confirmedCost: Math.round(confirmedCost * 100) / 100,
    estimatedCost: Math.round(estimatedCost * 100) / 100,
    totalTripDistanceKm,
    otherExpenses,
    budgetStatus,
    generationNotes: notes,
    recommendedDining,
    recommendedAccommodation,
    recommendedActivities,
  }
}

// ─── Recalculate an edited itinerary ─────────────────────────────────────────

// Published spots not tied to the Naawan Bus Terminal hub row — the picker
// a tourist uses to add a destination to an in-progress edit.
export async function getAddableSpotOptions() {
  return prisma.touristSpot.findMany({
    where: { status: "PUBLISHED", slug: { not: NAAWAN_BUS_TERMINAL_SLUG } },
    select: {
      id: true, name: true, shortDesc: true, coverImage: true,
      category: { select: { name: true, color: true } },
    },
    orderBy: { name: "asc" },
  })
}

export async function recalculateItinerary(input: RecalculateItineraryInput): Promise<GeneratedItinerary> {
  const { tripDetails, arrangement } = input
  const notes: string[] = []
  const groupSize = tripDetails.adultCount + tripDetails.childCount + tripDetails.seniorCount

  const spotIds = [...new Set(arrangement.map((a) => a.spotId))]
  const rawSpots = await prisma.touristSpot.findMany({
    where: { id: { in: spotIds } },
    select: {
      id: true, name: true, slug: true, shortDesc: true,
      coverImage: true, address: true, barangay: true,
      lat: true, lng: true,
      adultFee: true, childFee: true, seniorFee: true, entryFee: true,
      openingTime: true, closingTime: true,
      safetyNotes: true, travelTips: true,
      category: { select: { id: true, name: true, color: true, icon: true } },
      activities: { select: { id: true, name: true } },
    },
  })
  const spotsById = new Map(rawSpots.map((s) => [s.id, s as ItinerarySpot]))

  const generatedAt = new Date()
  const scheduleRows = await prisma.entranceFeeSchedule.findMany({
    where: { spotId: { in: spotIds }, isActive: true },
    select: { spotId: true, dayType: true, startTime: true, endTime: true, isActive: true, adultFee: true, childFee: true, seniorFee: true },
  })
  const schedulesBySpotId = new Map<string, EntranceSchedule[]>()
  for (const s of scheduleRows) {
    const list = schedulesBySpotId.get(s.spotId) ?? []
    list.push(s)
    schedulesBySpotId.set(s.spotId, list)
  }

  const cottageKeywordsAll = ["cottage", "room", "hut", "kubo"]
  const allCottageRateRows = await prisma.fareRate.findMany({
    where: {
      spotId: { in: spotIds },
      isActive: true,
      OR: cottageKeywordsAll.map((k) => ({ label: { contains: k, mode: "insensitive" as const } })),
    },
    select: { id: true, spotId: true, label: true, amount: true, description: true },
  })
  const cottagesBySpotId: Record<string, CottageOption[]> = {}
  for (const r of allCottageRateRows) {
    if (!cottagesBySpotId[r.spotId]) cottagesBySpotId[r.spotId] = []
    cottagesBySpotId[r.spotId].push({ id: r.id, label: r.label, description: r.description ?? null, ratePerDay: r.amount })
  }

  const hubSpot = await prisma.touristSpot.findFirst({
    where: { slug: NAAWAN_BUS_TERMINAL_SLUG },
    select: { id: true, name: true, lat: true, lng: true },
  })

  const routeLookupIds = hubSpot ? [...spotIds, hubSpot.id] : spotIds
  const routeRows = await prisma.transportRoute.findMany({
    where: { isActive: true, fromSpotId: { in: routeLookupIds }, toSpotId: { in: routeLookupIds } },
    select: { fromSpotId: true, toSpotId: true, transportType: true, fare: true },
  })
  const routesByPair = new Map<string, { fare: number; transportType: TransportType }[]>()
  for (const r of routeRows) {
    const key = [r.fromSpotId, r.toSpotId].sort().join("|")
    const list = routesByPair.get(key) ?? []
    list.push({ fare: r.fare, transportType: r.transportType })
    routesByPair.set(key, list)
  }

  const dailyStartTime = "08:00"
  const stopDuration = tripDetails.pace === "PACKED" ? 90 : tripDetails.pace === "RELAXED" ? 150 : 120
  const travelBuffer = 30
  const preferredTransport = (tripDetails.preferredTransport as TransportType | undefined) ?? null
  const startedFromHub = tripDetails.startingLat == null && tripDetails.startingLng == null && !!hubSpot

  const byDay = new Map<number, typeof arrangement>()
  for (const a of [...arrangement].sort((x, y) => x.order - y.order)) {
    if (!spotsById.has(a.spotId)) continue // defensively skip ids that no longer resolve to a spot
    const list = byDay.get(a.dayNumber) ?? []
    list.push(a)
    byDay.set(a.dayNumber, list)
  }

  const generatedStops: GeneratedStop[] = []
  let totalEntranceCost = 0
  let totalTransportCost = 0

  for (const day of [...byDay.keys()].sort((a, b) => a - b)) {
    let dayTime = dailyStartTime
    let curLat = tripDetails.startingLat ?? hubSpot?.lat ?? null
    let curLng = tripDetails.startingLng ?? hubSpot?.lng ?? null
    let curSpotId: string | null = null
    let curSpotName = hubSpot?.name ?? tripDetails.startingLocation

    const dayItems = byDay.get(day)!
    dayItems.forEach((item, idx) => {
      const spot = spotsById.get(item.spotId)!

      if (!isOpenAt(spot, dayTime)) {
        notes.push(`"${spot.name}" may be closed at its estimated arrival time (${formatTime12(dayTime)}) on Day ${day} — you may want to reorder it.`)
      }

      const fees = resolveEntranceFees(spot, schedulesBySpotId.get(spot.id), generatedAt)
      const entrance =
        fees.adultFeeVal * tripDetails.adultCount + fees.childFeeVal * tripDetails.childCount + fees.seniorFeeVal * tripDetails.seniorCount

      let transportCost = 0
      let distanceKm: number | null = null
      const transportFromLabel = curSpotName
      if (!tripDetails.hasOwnVehicle) {
        const result = curSpotId
          ? resolveLegTransport(curSpotId, spot.id, curLat!, curLng!, spot.lat, spot.lng, preferredTransport, routesByPair, curSpotName, spot.name, notes)
          : startedFromHub && hubSpot
            ? resolveLegTransport(hubSpot.id, spot.id, hubSpot.lat, hubSpot.lng, spot.lat, spot.lng, preferredTransport, routesByPair, hubSpot.name, spot.name, notes)
            : estimateStartingLegCost(curLat, curLng, spot.lat, spot.lng, preferredTransport, notes)
        transportCost = result.cost
        distanceKm = result.distanceKm
      } else {
        distanceKm = curLat != null && curLng != null ? Math.round(haversineKm(curLat, curLng, spot.lat, spot.lng) * 10) / 10 : null
      }

      totalEntranceCost += entrance
      totalTransportCost += transportCost

      generatedStops.push({
        spot,
        dayNumber: day,
        order: idx + 1,
        estimatedArrivalTime: formatTime12(dayTime),
        estimatedDurationMinutes: stopDuration,
        entranceCost: entrance,
        adultFeeApplied: fees.adultFeeVal,
        childFeeApplied: fees.childFeeVal,
        seniorFeeApplied: fees.seniorFeeVal,
        transportCostFromPrevious: transportCost,
        transportFromLabel,
        distanceFromPreviousKm: distanceKm,
        notes: spot.travelTips ?? null,
        availableCottages: cottagesBySpotId[spot.id] ?? [],
      })

      dayTime = addMinutes(dayTime, stopDuration + travelBuffer)
      curLat = spot.lat
      curLng = spot.lng
      curSpotId = spot.id
      curSpotName = spot.name
    })
  }

  const recommendedActivities = await generateActivityRecommendations(
    generatedStops.map((s) => ({ spot: s.spot, dayNumber: s.dayNumber }))
  )
  const totalActivityCost = recommendedActivities.reduce((sum, a) => sum + (a.price ?? 0) * groupSize, 0)

  const recommendedDining = tripDetails.includeMeals
    ? await generateDiningRecommendations(
        generatedStops.map((s) => ({ spot: s.spot, dayNumber: s.dayNumber })),
        tripDetails.numberOfDays,
        groupSize,
        tripDetails.budget
      )
    : []
  const totalMealCost = recommendedDining.reduce((sum, d) => sum + d.estimatedCostPerPerson * groupSize, 0)

  const numberOfNights = Math.max(1, tripDetails.numberOfDays - 1)
  const recommendedAccommodation = tripDetails.includeAccommodation
    ? await selectAccommodationRecommendation(tripDetails.budget, groupSize, numberOfNights)
    : null
  const totalAccommodationCost = recommendedAccommodation?.totalCost ?? 0

  const totalTripDistanceKm = Math.round(
    generatedStops.reduce((sum, s) => sum + (s.distanceFromPreviousKm ?? 0), 0) * 10
  ) / 10

  if (tripDetails.hasOwnVehicle) {
    notes.push("Transport costs excluded — tourist has own vehicle.")
  }

  const confirmedCost = totalEntranceCost + totalTransportCost + totalActivityCost
  const estimatedCost = totalMealCost + totalAccommodationCost
  const totalEstimatedCost = confirmedCost + estimatedCost
  const budgetRatio = totalEstimatedCost / tripDetails.budget
  const budgetStatus: BudgetStatus =
    budgetRatio > 1 ? "OVER_BUDGET" : budgetRatio > 0.85 ? "NEAR_LIMIT" : "WITHIN_BUDGET"

  if (budgetStatus === "OVER_BUDGET") {
    notes.push(
      `Total estimated cost (₱${totalEstimatedCost.toLocaleString()}) exceeds your budget of ₱${tripDetails.budget.toLocaleString()}.`
    )
  }

  const otherExpenses = { parking: 100, souvenirs: 120, contingency: 100, total: 320 }

  return {
    theme: tripDetails.theme as ItineraryTheme,
    startDate: tripDetails.startDate,
    startingLocation: tripDetails.startingLocation,
    numberOfDays: tripDetails.numberOfDays,
    groupSize,
    adultCount: tripDetails.adultCount,
    childCount: tripDetails.childCount,
    seniorCount: tripDetails.seniorCount,
    pace: tripDetails.pace,
    budget: tripDetails.budget,
    hasOwnVehicle: tripDetails.hasOwnVehicle,
    includeCottage: tripDetails.includeCottage ?? false,
    includeAccommodation: tripDetails.includeAccommodation ?? false,
    stops: generatedStops,
    totalEntranceCost: Math.round(totalEntranceCost * 100) / 100,
    totalTransportCost: Math.round(totalTransportCost * 100) / 100,
    totalActivityCost: Math.round(totalActivityCost * 100) / 100,
    totalMealCost: Math.round(totalMealCost * 100) / 100,
    totalAccommodationCost: Math.round(totalAccommodationCost * 100) / 100,
    totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
    confirmedCost: Math.round(confirmedCost * 100) / 100,
    estimatedCost: Math.round(estimatedCost * 100) / 100,
    totalTripDistanceKm,
    otherExpenses,
    budgetStatus,
    generationNotes: notes,
    recommendedDining,
    recommendedAccommodation,
    recommendedActivities,
  }
}

// ─── Save itinerary ───────────────────────────────────────────────────────────

export async function saveItinerary(
  input: SaveItineraryInput,
  userId: string | null
): Promise<{ id: string; shareToken: string }> {
  const itinerary = await prisma.itinerary.create({
    data: {
      name: input.name,
      userId: userId ?? undefined,
      theme: input.tripDetails ? (input.theme as ItineraryTheme) : "COMPLETE_CIRCUIT",
      startDate: new Date(input.tripDetails.startDate),
      startingLocation: input.tripDetails.startingLocation,
      numberOfDays: input.tripDetails.numberOfDays,
      groupSize:
        input.tripDetails.adultCount + input.tripDetails.childCount + input.tripDetails.seniorCount,
      adultCount: input.tripDetails.adultCount,
      childCount: input.tripDetails.childCount,
      seniorCount: input.tripDetails.seniorCount,
      budget: input.tripDetails.budget,
      preferredTransport:
        (input.tripDetails.preferredTransport as TransportType | undefined) ?? undefined,
      includeMeals: input.tripDetails.includeMeals,
      pace: input.tripDetails.pace,
      totalEntranceCost: input.totalEntranceCost,
      totalTransportCost: input.totalTransportCost,
      totalMealCost: input.totalMealCost,
      totalEstimatedCost: input.totalEstimatedCost,
      budgetStatus: input.budgetStatus as BudgetStatus,
      generationNotes: input.generationNotes,
      isPublic: true,
      stops: {
        create: input.stops.map((s) => ({
          spotId: s.spotId,
          dayNumber: s.dayNumber,
          order: s.order,
          estimatedArrivalTime: s.estimatedArrivalTime,
          estimatedDurationMinutes: s.estimatedDurationMinutes,
          entranceCost: s.entranceCost,
          transportCostFromPrevious: s.transportCostFromPrevious,
          distanceFromPreviousKm: s.distanceFromPreviousKm,
          notes: s.notes,
        })),
      },
    },
    select: { id: true, shareToken: true },
  })

  return itinerary
}

// ─── Fetch public itinerary ───────────────────────────────────────────────────

export async function getPublicItinerary(idOrToken: string) {
  return prisma.itinerary.findFirst({
    where: {
      OR: [{ id: idOrToken }, { shareToken: idOrToken }],
      isPublic: true,
    },
    select: {
      id: true,
      shareToken: true,
      name: true,
      theme: true,
      startDate: true,
      startingLocation: true,
      numberOfDays: true,
      groupSize: true,
      adultCount: true,
      childCount: true,
      seniorCount: true,
      budget: true,
      preferredTransport: true,
      includeMeals: true,
      pace: true,
      totalEntranceCost: true,
      totalTransportCost: true,
      totalMealCost: true,
      totalEstimatedCost: true,
      budgetStatus: true,
      generationNotes: true,
      createdAt: true,
      stops: {
        select: {
          id: true,
          dayNumber: true,
          order: true,
          estimatedArrivalTime: true,
          estimatedDurationMinutes: true,
          entranceCost: true,
          transportCostFromPrevious: true,
          distanceFromPreviousKm: true,
          notes: true,
          spot: {
            select: {
              id: true, name: true, slug: true, shortDesc: true,
              coverImage: true, address: true, barangay: true,
              lat: true, lng: true,
              adultFee: true, openingTime: true, closingTime: true,
              safetyNotes: true,
              category: { select: { name: true, color: true, icon: true } },
              activities: { select: { name: true } },
            },
          },
        },
        orderBy: [{ dayNumber: "asc" }, { order: "asc" }],
      },
    },
  })
}
