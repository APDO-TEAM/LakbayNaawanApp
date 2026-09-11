import { prisma } from "@/lib/db/prisma"
import type { GenerateItineraryInput, SaveItineraryInput } from "@/lib/validations/itinerary.schema"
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
  meal: "Breakfast" | "Lunch" | "Dinner"
  name: string
  cuisine: string
  description: string
  bestTime: string
  priceRange: string
  spotId?: string
  slug?: string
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
  totalEntranceCost: number
  totalTransportCost: number
  totalMealCost: number
  totalEstimatedCost: number
  totalTripDistanceKm: number
  otherExpenses: { parking: number; souvenirs: number; contingency: number; total: number }
  budgetStatus: BudgetStatus
  generationNotes: string[]
  recommendedDining: DiningRecommendation[]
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
  const adultFeeVal = spot.adultFee ?? spot.entryFee ?? 0
  const childFeeVal = spot.childFee ?? adultFeeVal
  const seniorFeeVal = spot.seniorFee ?? adultFeeVal
  return { adultFeeVal, childFeeVal, seniorFeeVal }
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

// ─── AI + DB: generate dining recommendations ────────────────────────────────

async function generateDiningRecommendations(
  groupSize: number,
  numberOfDays: number,
  budget: number
): Promise<DiningRecommendation[]> {
  // 1. Pull real dining establishments from the DiningEstablishment table
  const realDining = await prisma.diningEstablishment.findMany({
    where: { availability: "AVAILABLE" },
    select: {
      id: true, name: true, slug: true, shortDesc: true,
      recommendedMeals: true, priceMin: true, priceMax: true, facebookUrl: true,
    },
    orderBy: [{ featured: "desc" }, { rating: "desc" }],
    take: 9,
  })

  // Map recommended meals to meal slot
  const bySlot: Record<"Breakfast" | "Lunch" | "Dinner", typeof realDining> = {
    Breakfast: realDining.filter((d) => d.recommendedMeals.includes("BREAKFAST")),
    Lunch: realDining.filter((d) => d.recommendedMeals.includes("LUNCH")),
    Dinner: realDining.filter((d) => d.recommendedMeals.includes("DINNER")),
  }

  const budgetPerMeal = Math.round((budget / numberOfDays / groupSize) * 0.33)

  // If we have enough real records, skip Gemini entirely
  if (bySlot.Breakfast.length > 0 && bySlot.Lunch.length > 0 && bySlot.Dinner.length > 0) {
    // Pick different establishments for each meal to avoid repeating the same place
    const usedIds = new Set<string>()
    const pickUnique = (slot: "Breakfast" | "Lunch" | "Dinner") => {
      const preferred = bySlot[slot].find((d) => !usedIds.has(d.id))
      const chosen = preferred ?? bySlot[slot][0]!
      usedIds.add(chosen.id)
      return chosen
    }

    return (["Breakfast", "Lunch", "Dinner"] as const).map((meal) => {
      const d = pickUnique(meal)
      const bestTime = meal === "Breakfast" ? "7:00 AM" : meal === "Lunch" ? "12:00 PM" : "6:30 PM"
      return {
        meal,
        name: d.name,
        cuisine: "Filipino Local",
        description: d.shortDesc,
        bestTime,
        priceRange: d.priceMin != null && d.priceMax != null ? `₱${d.priceMin}-${d.priceMax}` : "Varies",
        spotId: d.id,
        slug: d.slug,
      }
    })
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

      return parsed.map((d) => {
        const dbMatch = dbSpots.find(s => s.name.toLowerCase().includes(d.name.toLowerCase().split(" ")[0]))
        return {
          meal: d.meal,
          name: d.name,
          cuisine: d.cuisine,
          description: d.description,
          bestTime: d.bestTime,
          priceRange: d.priceRange,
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
      meal: "Breakfast",
      name: "Local Carinderia",
      cuisine: "Filipino Breakfast",
      description: "Start your day with silog meals and fresh brewed coffee.",
      bestTime: "7:00 AM",
      priceRange: `₱${Math.round(budgetPerMeal * 0.5)}-${budgetPerMeal}`,
    },
    {
      meal: "Lunch",
      name: "Naawan Public Market",
      cuisine: "Filipino Local",
      description: "Fresh seafood from Macajalar Bay — grilled fish and kinilaw.",
      bestTime: "12:00 PM",
      priceRange: `₱${budgetPerMeal}-${Math.round(budgetPerMeal * 1.5)}`,
    },
    {
      meal: "Dinner",
      name: "Seaside Grill",
      cuisine: "Filipino Grilled",
      description: "End the day with BBQ and fresh catch along the bay.",
      bestTime: "6:30 PM",
      priceRange: `₱${Math.round(budgetPerMeal * 1.2)}-${Math.round(budgetPerMeal * 2)}`,
    },
  ]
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

  // Supplement with other published spots if theme has too few destinations
  let selectedSpots = spots.slice(0, maxStops)
  if (selectedSpots.length < maxStops) {
    const usedIds = new Set(selectedSpots.map((s) => s.id))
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
      take: maxStops - selectedSpots.length,
    })
    selectedSpots = [...selectedSpots, ...(supplemental as ItinerarySpot[])]
    if (supplemental.length > 0) {
      notes.push(
        `${supplemental.length} destination${supplemental.length !== 1 ? "s" : ""} from other categories added to fill your ${input.numberOfDays}-day itinerary.`
      )
    }
  }

  // 2a. Fetch each selected spot's active Entrance Fee Schedule (single query,
  // grouped by spotId) — this is the authoritative source for entrance fees
  // whenever an admin has configured one; the flat adultFee/childFee/seniorFee
  // columns are only a fallback. Resolved once against a fixed "now" so a
  // single generation stays internally consistent even if the schedule is
  // time-of-day-aware (e.g. a Weekend Rate).
  const generatedAt = new Date()
  const scheduleRows = await prisma.entranceFeeSchedule.findMany({
    where: { spotId: { in: selectedSpots.map((s) => s.id) }, isActive: true },
    select: { spotId: true, dayType: true, startTime: true, endTime: true, isActive: true, adultFee: true, childFee: true, seniorFee: true },
  })
  const schedulesBySpotId = new Map<string, EntranceSchedule[]>()
  for (const s of scheduleRows) {
    const list = schedulesBySpotId.get(s.spotId) ?? []
    list.push(s)
    schedulesBySpotId.set(s.spotId, list)
  }

  // 2b. Trim destinations to fit the effective budget (entrance fees only —
  // transport isn't resolved until stops are ordered below, and meals/cottage
  // are handled separately). Always keeps at least one stop so the itinerary
  // is never empty, even if a single destination already exceeds the budget.
  {
    let runningEntranceCost = 0
    let cutoffIndex = selectedSpots.length
    for (let i = 0; i < selectedSpots.length; i++) {
      const s = selectedSpots[i]
      const { adultFeeVal, childFeeVal, seniorFeeVal } = resolveEntranceFees(s, schedulesBySpotId.get(s.id), generatedAt)
      const stopEntrance =
        adultFeeVal * input.adultCount + childFeeVal * input.childCount + seniorFeeVal * input.seniorCount
      if (i > 0 && runningEntranceCost + stopEntrance > effectiveBudget) {
        cutoffIndex = i
        break
      }
      runningEntranceCost += stopEntrance
    }
    if (cutoffIndex < selectedSpots.length) {
      notes.push(
        `Trimmed to ${cutoffIndex} destination${cutoffIndex !== 1 ? "s" : ""} (from ${selectedSpots.length}) to fit your budget.`
      )
      selectedSpots = selectedSpots.slice(0, cutoffIndex)
    }
  }

  // 3a. Fetch cottage FareRates for all selected spots (single query, grouped by spotId)
  const cottageKeywordsAll = ["cottage", "room", "hut", "kubo"]
  const allCottageRateRows = await prisma.fareRate.findMany({
    where: {
      spotId: { in: selectedSpots.map((s) => s.id) },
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

  // 3b. Look up the Naawan Bus Terminal — the fixed, admin-registered origin
  // point tourists depart from. It's a TouristSpot row like any other (so it
  // can be a route endpoint via the normal From/To dropdown), but kept in
  // DRAFT status so it never surfaces as a selectable destination anywhere
  // published (destinations page, search, map, or the queries above). Used
  // below so the first leg (start -> first stop) is priced from a real
  // registered route too, just like every other leg, instead of a distance
  // estimate.
  const hubSpot = await prisma.touristSpot.findFirst({
    where: { slug: NAAWAN_BUS_TERMINAL_SLUG },
    select: { id: true, name: true, lat: true, lng: true },
  })

  // 3c. Fetch registered transport routes between the selected spots, plus
  // from the terminal to each of them (single query). Routes are undirected —
  // a route registered as A->B also covers B->A — so the lookup key sorts the
  // two spot IDs.
  const selectedSpotIds = selectedSpots.map((s) => s.id)
  const routeLookupIds = hubSpot ? [...selectedSpotIds, hubSpot.id] : selectedSpotIds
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

  // 3. Generate AI tips for all selected spots (in parallel with distribution)
  const aiNotes = await generateAINotes(selectedSpots, input.theme, groupSize, input.pace)

  // 4. Distribute stops across days
  const dailyStartTime = "08:00"
  const stopDuration = input.pace === "PACKED" ? 90 : input.pace === "RELAXED" ? 150 : 120
  const travelBuffer = 30 // minutes between stops

  const generatedStops: GeneratedStop[] = []
  let totalEntranceCost = 0
  let totalTransportCost = 0

  let prevLat: number | null = null
  let prevLng: number | null = null
  let prevSpotId: string | null = null
  let prevSpotName: string | null = null

  // Track per-day arrival time
  const dayCurrentTime: Record<number, string> = {}

  for (let i = 0; i < selectedSpots.length; i++) {
    const spot = selectedSpots[i]
    const dayNumber = Math.floor(i / stopsPerDay) + 1
    const order = (i % stopsPerDay) + 1

    // Initialize day time
    if (!dayCurrentTime[dayNumber]) {
      dayCurrentTime[dayNumber] = dailyStartTime
    }

    const arrivalTime = dayCurrentTime[dayNumber]

    // Entrance cost — priced per traveler category from the spot's active
    // Entrance Fee Schedule when one is configured, else the flat fee columns.
    const { adultFeeVal, childFeeVal, seniorFeeVal } = resolveEntranceFees(spot, schedulesBySpotId.get(spot.id), generatedAt)
    const entrance =
      adultFeeVal * input.adultCount +
      childFeeVal * input.childCount +
      seniorFeeVal * input.seniorCount
    totalEntranceCost += entrance

    // Transport from previous (skip per-stop cost when tourist has own vehicle).
    // The very first stop's "previous" is the Naawan Bus Terminal, not a free
    // map pin — tourists are assumed to depart from there, so this leg is
    // priced from a registered route exactly like every other leg.
    let transportCost = 0
    let distanceKm: number | null = null
    const transportFromLabel = prevSpotName ?? hubSpot?.name ?? input.startingLocation
    if (!input.hasOwnVehicle) {
      const preferredTransport = (input.preferredTransport as TransportType | undefined) ?? null
      const result = prevSpotId
        ? resolveLegTransport(
            prevSpotId, spot.id, prevLat!, prevLng!, spot.lat, spot.lng,
            preferredTransport, routesByPair, prevSpotName!, spot.name, notes
          )
        : hubSpot
          ? resolveLegTransport(
              hubSpot.id, spot.id, hubSpot.lat, hubSpot.lng, spot.lat, spot.lng,
              preferredTransport, routesByPair, hubSpot.name, spot.name, notes
            )
          : estimateStartingLegCost(prevLat, prevLng, spot.lat, spot.lng, preferredTransport, notes)
      transportCost = result.cost
      distanceKm = result.distanceKm
    } else {
      distanceKm = prevLat !== null && prevLng !== null && spot.lat !== null && spot.lng !== null
        ? Math.round(haversineKm(prevLat, prevLng, spot.lat!, spot.lng!) * 10) / 10
        : null
    }
    totalTransportCost += transportCost

    generatedStops.push({
      spot,
      dayNumber,
      order,
      estimatedArrivalTime: formatTime12(arrivalTime),
      estimatedDurationMinutes: stopDuration,
      entranceCost: entrance,
      adultFeeApplied: adultFeeVal,
      childFeeApplied: childFeeVal,
      seniorFeeApplied: seniorFeeVal,
      transportCostFromPrevious: transportCost,
      transportFromLabel,
      distanceFromPreviousKm: distanceKm,
      notes: aiNotes[spot.name] ?? spot.travelTips ?? null,
      availableCottages: cottagesBySpotId[spot.id] ?? [],
    })

    // Advance time
    dayCurrentTime[dayNumber] = addMinutes(arrivalTime, stopDuration + travelBuffer)
    prevLat = spot.lat
    prevLng = spot.lng
    prevSpotId = spot.id
    prevSpotName = spot.name
  }

  // 5. Dining recommendations — informational only, no cost estimate. Actual meal
  // prices vary too much by order/restaurant to fold into the budget total.
  const totalMealCost = 0

  const recommendedDining = input.includeMeals
    ? await generateDiningRecommendations(groupSize, input.numberOfDays, input.budget)
    : []

  // Total trip distance
  const totalTripDistanceKm = Math.round(
    generatedStops.reduce((sum, s) => sum + (s.distanceFromPreviousKm ?? 0), 0) * 10
  ) / 10

  if (input.hasOwnVehicle) {
    notes.push("Transport costs excluded — tourist has own vehicle.")
  }

  // 6. Total and budget status — cottage is user-selected client-side, not pre-included
  const totalEstimatedCost = totalEntranceCost + totalTransportCost + totalMealCost
  const budgetRatio = totalEstimatedCost / input.budget
  const budgetStatus: BudgetStatus =
    budgetRatio > 1 ? "OVER_BUDGET" : budgetRatio > 0.85 ? "NEAR_LIMIT" : "WITHIN_BUDGET"

  if (budgetStatus === "OVER_BUDGET") {
    notes.push(
      `Total estimated cost (₱${totalEstimatedCost.toLocaleString()}) exceeds your budget of ₱${input.budget.toLocaleString()}.`
    )
  }

  if (selectedSpots.length < spots.length) {
    notes.push(`Showing ${selectedSpots.length} of ${spots.length} matching destinations based on your pace and days.`)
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
    stops: generatedStops,
    totalEntranceCost: Math.round(totalEntranceCost * 100) / 100,
    totalTransportCost: Math.round(totalTransportCost * 100) / 100,
    totalMealCost: Math.round(totalMealCost * 100) / 100,
    totalEstimatedCost: Math.round(totalEstimatedCost * 100) / 100,
    totalTripDistanceKm,
    otherExpenses,
    budgetStatus,
    generationNotes: notes,
    recommendedDining,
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
