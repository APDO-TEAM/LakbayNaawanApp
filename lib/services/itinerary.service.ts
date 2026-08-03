import { prisma } from "@/lib/db/prisma"
import type { GenerateItineraryInput, SaveItineraryInput } from "@/lib/validations/itinerary.schema"
import type { BudgetStatus, ItineraryTheme, TransportType } from "@prisma/client"
import { GoogleGenAI } from "@google/genai"
import { getDriverById } from "@/lib/services/driver.service"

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
  transportCostFromPrevious: number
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
  estimatedCost: number
  spotId?: string
  slug?: string
}

export interface DriverDetail {
  id: string
  name: string
  phone: string | null
  vehicleType: string
  vehiclePlate: string | null
  feePerDay: number
  passengerCapacity: number | null
}

export interface GeneratedItinerary {
  theme: ItineraryTheme
  startDate: string
  startingLocation: string
  numberOfDays: number
  groupSize: number
  budget: number
  hasOwnVehicle: boolean
  includeCottage: boolean
  driverDetails: DriverDetail | null
  stops: GeneratedStop[]
  totalEntranceCost: number
  totalTransportCost: number
  totalDriverFee: number
  totalMealCost: number
  totalEstimatedCost: number
  totalTripDistanceKm: number
  otherExpenses: { parking: number; souvenirs: number; contingency: number; total: number }
  budgetStatus: BudgetStatus
  generationNotes: string[]
  recommendedDining: DiningRecommendation[]
}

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

async function estimateTransportCost(
  fromLat: number | null,
  fromLng: number | null,
  toLat: number,
  toLng: number,
  preferredTransport: TransportType | null,
  groupSize: number,
  fares: Awaited<ReturnType<typeof getTransportFares>>,
  notes: string[]
): Promise<{ cost: number; distanceKm: number | null }> {
  let distanceKm: number | null = null

  if (fromLat !== null && fromLng !== null) {
    distanceKm = Math.round(haversineKm(fromLat, fromLng, toLat, toLng) * 10) / 10
  }

  // Try to find a matching fare
  if (fares.length > 0) {
    const best = fares.find(
      (f) =>
        (!preferredTransport || f.transportType === preferredTransport) &&
        f.isActive
    ) ?? fares[0]

    if (best) {
      const cost = best.baseFare + best.farePerPerson * Math.max(0, groupSize - 1)
      return { cost: Math.round(cost * 100) / 100, distanceKm }
    }
  }

  // Fallback: simple distance-based estimate
  if (distanceKm !== null) {
    const ratePerKm = preferredTransport === "HABAL_HABAL" ? 12 : preferredTransport === "VAN" ? 8 : 10
    const estimated = Math.max(20, distanceKm * ratePerKm)
    notes.push(`Transport cost estimated at ₱${ratePerKm}/km (no exact fare on record).`)
    return { cost: Math.round(estimated * 100) / 100, distanceKm }
  }

  notes.push("Transport cost unavailable — no fare data found.")
  return { cost: 0, distanceKm: null }
}

async function getTransportFares() {
  return prisma.transportFare.findMany({ where: { isActive: true } })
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
      category: true, priceRange: true, facebookUrl: true,
    },
    orderBy: [{ featured: "desc" }, { rating: "desc" }],
    take: 9,
  })

  // Map category to meal slot
  const bySlot: Record<"Breakfast" | "Lunch" | "Dinner", typeof realDining> = {
    Breakfast: realDining.filter((d) => d.category === "BREAKFAST" || d.category === "ALL_DAY"),
    Lunch: realDining.filter((d) => d.category === "LUNCH" || d.category === "ALL_DAY"),
    Dinner: realDining.filter((d) => d.category === "DINNER" || d.category === "ALL_DAY"),
  }

  const budgetPerMeal = Math.round((budget / numberOfDays / groupSize) * 0.33)

  // If we have enough real records, skip Gemini entirely
  if (bySlot.Breakfast.length > 0 && bySlot.Lunch.length > 0 && bySlot.Dinner.length > 0) {
    const priceRangeLabel = (pr: string) =>
      pr === "BUDGET" ? `₱${Math.round(budgetPerMeal * 0.5)}-${budgetPerMeal}`
        : pr === "MID" ? `₱${budgetPerMeal}-${Math.round(budgetPerMeal * 1.5)}`
        : `₱${Math.round(budgetPerMeal * 1.5)}-${Math.round(budgetPerMeal * 2.5)}`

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
      const multiplier = meal === "Breakfast" ? 1 : meal === "Lunch" ? 1.2 : 1.5
      return {
        meal,
        name: d.name,
        cuisine: "Filipino Local",
        description: d.shortDesc,
        bestTime,
        priceRange: priceRangeLabel(d.priceRange),
        estimatedCost: Math.round(budgetPerMeal * multiplier) * groupSize,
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
- priceRange: e.g. "₱80-150"
- estimatedCostPerPerson: number (PHP)`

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
        estimatedCostPerPerson: number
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
          estimatedCost: (d.estimatedCostPerPerson ?? budgetPerMeal) * groupSize,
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
      estimatedCost: budgetPerMeal * groupSize,
    },
    {
      meal: "Lunch",
      name: "Naawan Public Market",
      cuisine: "Filipino Local",
      description: "Fresh seafood from Macajalar Bay — grilled fish and kinilaw.",
      bestTime: "12:00 PM",
      priceRange: `₱${budgetPerMeal}-${Math.round(budgetPerMeal * 1.5)}`,
      estimatedCost: Math.round(budgetPerMeal * 1.2) * groupSize,
    },
    {
      meal: "Dinner",
      name: "Seaside Grill",
      cuisine: "Filipino Grilled",
      description: "End the day with BBQ and fresh catch along the bay.",
      bestTime: "6:30 PM",
      priceRange: `₱${Math.round(budgetPerMeal * 1.2)}-${Math.round(budgetPerMeal * 2)}`,
      estimatedCost: Math.round(budgetPerMeal * 1.5) * groupSize,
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
  const fares = await getTransportFares()

  // 1. Fetch relevant published spots
  let spots: ItinerarySpot[] = []

  if (input.theme === "COMPLETE_CIRCUIT" || input.circuitId) {
    // Use specific circuit by ID if provided, otherwise first published circuit
    const circuitWhere = input.circuitId
      ? { id: input.circuitId }
      : { isPublished: true }
    const circuit = await prisma.tourismCircuit.findFirst({
      where: circuitWhere,
      include: {
        stops: {
          where: { isActive: true },
          include: {
            spot: {
              select: {
                id: true, name: true, slug: true, shortDesc: true,
                coverImage: true, address: true, barangay: true,
                lat: true, lng: true,
                adultFee: true, childFee: true, seniorFee: true, entryFee: true,
                openingTime: true, closingTime: true,
                safetyNotes: true, travelTips: true, status: true,
                category: { select: { id: true, name: true, color: true, icon: true } },
                activities: { select: { id: true, name: true } },
              },
            },
          },
          orderBy: { sequence: "asc" },
        },
      },
      orderBy: { createdAt: "asc" },
    })

    if (circuit && circuit.stops.length > 0) {
      spots = circuit.stops
        .filter((s) => s.spot.status === "PUBLISHED")
        .map((s) => s.spot as ItinerarySpot)
    } else {
      notes.push("No published circuit found — using all available published spots.")
    }
  }

  // Fallback or non-circuit themes: query by category/activity
  if (spots.length === 0) {
    const categorySlugs = THEME_CATEGORY_SLUGS[input.theme] ?? []
    const activityNames = THEME_ACTIVITY_NAMES[input.theme] ?? []

    const rawSpots = await prisma.touristSpot.findMany({
      where: {
        status: "PUBLISHED",
        ...(categorySlugs.length > 0 && {
          category: { slug: { in: categorySlugs } },
        }),
        ...(activityNames.length > 0 && {
          activities: {
            some: { name: { in: activityNames.map((n) => n), mode: "insensitive" } },
          },
        }),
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
      orderBy: [{ featured: "desc" }, { visitCount: "desc" }],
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
      orderBy: { visitCount: "desc" },
    })
    spots = fallback as ItinerarySpot[]
  }

  // 2. Determine stops per day based on pace
  const stopsPerDay =
    input.pace === "PACKED" ? 4 : input.pace === "RELAXED" ? 2 : 3
  const maxStops = input.numberOfDays * stopsPerDay

  // Supplement with other published spots if theme has too few destinations
  let selectedSpots = spots.slice(0, maxStops)
  if (selectedSpots.length < maxStops && input.theme !== "COMPLETE_CIRCUIT") {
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
      orderBy: [{ featured: "desc" }, { visitCount: "desc" }],
      take: maxStops - selectedSpots.length,
    })
    selectedSpots = [...selectedSpots, ...(supplemental as ItinerarySpot[])]
    if (supplemental.length > 0) {
      notes.push(
        `${supplemental.length} destination${supplemental.length !== 1 ? "s" : ""} from other categories added to fill your ${input.numberOfDays}-day itinerary.`
      )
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

  // 3. Generate AI tips for all selected spots (in parallel with distribution)
  const aiNotes = await generateAINotes(selectedSpots, input.theme, input.groupSize, input.pace)

  // 4. Distribute stops across days
  const dailyStartTime = "08:00"
  const stopDuration = input.pace === "PACKED" ? 90 : input.pace === "RELAXED" ? 150 : 120
  const travelBuffer = 30 // minutes between stops

  const generatedStops: GeneratedStop[] = []
  let totalEntranceCost = 0
  let totalTransportCost = 0

  let prevLat: number | null = null
  let prevLng: number | null = null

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

    // Entrance cost
    const feePerPerson = spot.adultFee ?? spot.entryFee ?? 0
    const entrance = feePerPerson * input.groupSize
    totalEntranceCost += entrance

    // Transport from previous (skip per-stop cost when tourist has own vehicle)
    let transportCost = 0
    let distanceKm: number | null = null
    if (!input.hasOwnVehicle) {
      const result = await estimateTransportCost(
        prevLat, prevLng, spot.lat, spot.lng,
        (input.preferredTransport as TransportType | undefined) ?? null,
        input.groupSize, fares, notes
      )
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
      transportCostFromPrevious: transportCost,
      distanceFromPreviousKm: distanceKm,
      notes: aiNotes[spot.name] ?? spot.travelTips ?? null,
      availableCottages: cottagesBySpotId[spot.id] ?? [],
    })

    // Advance time
    dayCurrentTime[dayNumber] = addMinutes(arrivalTime, stopDuration + travelBuffer)
    prevLat = spot.lat
    prevLng = spot.lng
  }

  // 5. Meals + dining recommendations
  const mealCostPerPersonPerDay = 250
  const totalMealCost = input.includeMeals
    ? mealCostPerPersonPerDay * input.groupSize * input.numberOfDays
    : 0
  if (input.includeMeals) {
    notes.push(`Meal estimate: ₱${mealCostPerPersonPerDay}/person/day (market estimate).`)
  }

  const recommendedDining = input.includeMeals
    ? await generateDiningRecommendations(input.groupSize, input.numberOfDays, input.budget)
    : []

  // Total trip distance
  const totalTripDistanceKm = Math.round(
    generatedStops.reduce((sum, s) => sum + (s.distanceFromPreviousKm ?? 0), 0) * 10
  ) / 10

  // Driver fee (only when no own vehicle and a driver is selected)
  let driverFee = 0
  let driverDetails: DriverDetail | null = null
  if (!input.hasOwnVehicle && input.driverId) {
    const driver = await getDriverById(input.driverId)
    if (driver) {
      driverFee = driver.feePerDay * input.numberOfDays
      driverDetails = {
        id: driver.id,
        name: driver.name,
        phone: driver.phone ?? null,
        vehicleType: driver.vehicleType,
        vehiclePlate: driver.vehiclePlate ?? null,
        feePerDay: driver.feePerDay,
        passengerCapacity: driver.passengerCapacity ?? null,
      }
      notes.push(
        `Driver: ${driver.name} (${driver.vehicleType}) — ₱${driver.feePerDay.toLocaleString()}/day × ${input.numberOfDays} day${input.numberOfDays !== 1 ? "s" : ""} = ₱${driverFee.toLocaleString()}.`
      )
    }
  } else if (input.hasOwnVehicle) {
    notes.push("Transport costs excluded — tourist has own vehicle.")
  }

  // 6. Total and budget status — cottage is user-selected client-side, not pre-included
  const totalEstimatedCost = totalEntranceCost + totalTransportCost + totalMealCost + driverFee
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
    groupSize: input.groupSize,
    budget: input.budget,
    hasOwnVehicle: input.hasOwnVehicle,
    includeCottage: input.includeCottage ?? false,
    driverDetails,
    stops: generatedStops,
    totalEntranceCost: Math.round(totalEntranceCost * 100) / 100,
    totalTransportCost: Math.round(totalTransportCost * 100) / 100,
    totalDriverFee: Math.round(driverFee * 100) / 100,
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
      groupSize: input.tripDetails.groupSize,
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
