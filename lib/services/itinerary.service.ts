import { prisma } from "@/lib/db/prisma"
import { recordMissingFareRoutes, type MissingLeg } from "@/lib/services/transport-route.service"
import type { GenerateItineraryInput, RecalculateItineraryInput } from "@/lib/validations/itinerary.schema"
import { savedMealSchema, savedAccommodationSchema } from "@/lib/validations/itinerary.schema"
import type { BudgetStatus, ItineraryTheme, TransportType, FeeScheduleDayType } from "@prisma/client"
import { GoogleGenAI } from "@google/genai"
import { DISPLAYED_THEME_VALUES } from "@/lib/constants/itinerary-themes"
import { guideShape, type GuideRow } from "@/lib/utils/travel-guide-shape"
import { resolveEffectiveSchedule } from "@/lib/services/fee-schedule.service"
import {
  MEAL_TYPES,
  TRAVEL_BUFFER_MINUTES,
  accommodationNights,
  addMinutes,
  applyActivitySelection,
  baseStopDurationMinutes,
  buildTimeline,
  computeTimelineTotals,
  cursorAfterLunch,
  firstStopCursor,
  toMinutes,
  formatTime12,
  lunchAfterStopIndex,
} from "@/lib/services/itinerary-timeline"
import { DAY_END_MINUTES, PAST_DATE_MESSAGE, SAME_DAY_MESSAGE, firstDayStart, type ManilaNow } from "@/lib/utils/manila-time"
import { manilaNow } from "@/lib/services/manila-now"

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
  /** Set when the tourist picked this stop's arrival time ("HH:MM", 24h) — the timeline keeps it instead of estimating. */
  fixedArrivalTime?: string | null
  /** Set when the tourist picked this stop's visit length (#216); kept across edits */
  customDurationMinutes?: number | null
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
  /** The ride for the leg into this stop (registered route's type, else the preferred one); unset on saved plans and own-vehicle trips. */
  transportTypeFromPrevious?: TransportType | null
  /** Whether transportCostFromPrevious is a registered Transportation Fare Route fare (#135). */
  fareRegistered?: boolean
  /** Where this leg starts (How to Get There, #162); unset on older saved plans */
  fromPoint?: { lat: number; lng: number } | null
  /** Every registered ride for this leg, cheapest first (#162) */
  rideOptions?: RideOption[]
  /**
   * The travel instructions the Admin saved in this spot's active Travel Guide (#334) — the only
   * instructions How to Get There shows; empty when there are none. Refreshed on every (re)calculation.
   */
  travelInstructions?: string[]
  notes: string | null
  availableCottages: CottageOption[]
  // Activities offered at this destination the tourist can opt into (shown
  // as checkboxes). Nothing is pre-selected at generation time.
  availableActivities: ActivityRecommendation[]
  selectedActivityIds: string[]
  // Whole-group cost of the selected activities (price/person x group size),
  // expressed the same way entranceCost is.
  activityCost: number
}

export type MealType = "Breakfast" | "Lunch" | "Dinner"

export interface DiningRecommendation {
  dayNumber: number
  meal: MealType
  name: string
  cuisine: string
  description: string
  bestTime: string
  priceRange: string
  estimatedCostPerPerson: number
  coverImage: string | null
  menuImage: string | null
  /** #376: every menu photo of the place, browsed in the system carousel */
  menuImages?: string[]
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

// In the timeline every accommodation entry represents ONE night (the night
// after its day), so numberOfNights is 1 and totalCost is that night's price.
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

export type TimelineEntry =
  | { type: "STOP"; order: number; stop: GeneratedStop }
  | { type: "MEAL"; order: number; estimatedTime: string; meal: MealType; dining: DiningRecommendation }
  | { type: "ACCOMMODATION_CHECKIN"; order: number; estimatedTime: string; accommodation: AccommodationRecommendation }
  | { type: "ACCOMMODATION_CHECKOUT"; order: number; estimatedTime: string; accommodation: AccommodationRecommendation }

export interface GeneratedDay {
  dayNumber: number
  timeline: TimelineEntry[]
}

export type ItineraryStatus = "DRAFT" | "FINAL"

// A lean snapshot of the Travel Guide the tourist picked on the Starting
// Location step (Item 5) — shown as the itinerary's first entry so the
// journey into Naawan and the trip inside it read as one continuous plan.
export interface OriginTravelGuide {
  id: string
  originCity: string
  label: string
  googleMapsUrl: string | null
  steps: { title: string; transportType: string | null; estimatedDuration: string | null }[]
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
  // Single source of truth for what the tourist does each day — destinations,
  // meals, and check-in/check-out, in order, with cascaded times.
  days: GeneratedDay[]
  // Ephemeral UI state (never persisted): a freshly generated or edited plan
  // is a DRAFT; the tourist finalizes it before saving/printing/downloading.
  status: ItineraryStatus
  // Candidate pools for the "Change" controls on meal and stay slots.
  diningOptions: Record<MealType, DiningRecommendation[]>
  accommodationOptions: AccommodationRecommendation[]
  // Set only when the tourist chose "Coming from Outside Naawan" -> "Major
  // City" and that city has a published Travel Guide — rendered as the
  // itinerary's first entry, ahead of Day 1.
  originTravelGuide: OriginTravelGuide | null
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

// ─── Helper: does the trip start at the bus terminal? ───────────────────────

/**
 * The trip starts at Naawan Bus Terminal when no starting point was pinned, or when the pinned
 * point is the terminal itself (the "Naawan Bus Terminal" quick choice, or Plan My Itinerary on a
 * tourist spot) — then the terminal's registered fare routes price the first ride (#183).
 */
export function startsAtHub(lat: number | null | undefined, lng: number | null | undefined, hub: { lat: number; lng: number } | null): boolean {
  if (!hub) return false
  if (lat == null || lng == null) return true
  return haversineKm(lat, lng, hub.lat, hub.lng) <= 0.15
}

/** A ready-made theme with no published destinations assigned in Admin → Itinerary Themes (#213). */
export class ThemeWithoutDestinationsError extends Error {
  constructor() { super("This theme has no destinations yet. Please choose another theme or Choose My Tourist Spots.") }
}

// ─── Helper: estimate transport cost ─────────────────────────────────────────

/** A registered ride option for one leg (How to Get There, #162) */
export interface RideOption { transportType: TransportType; fare: number }
type LegTransport = { cost: number; distanceKm: number | null; transportType: TransportType | null; fareRegistered: boolean; options: RideOption[] }
type RouteLookup = Map<string, { fare: number; transportType: TransportType }[]>

/** Active routes keyed "fromId|toId"; a reverse-route fare fills B->A only where B->A has no fare of that type. */
function buildRouteLookup(rows: { fromSpotId: string; toSpotId: string; transportType: TransportType; fare: number; isBidirectional: boolean }[]): RouteLookup {
  const lookup: RouteLookup = new Map()
  const add = (key: string, r: { fare: number; transportType: TransportType }) => {
    const list = lookup.get(key) ?? []
    if (!list.some((x) => x.transportType === r.transportType)) list.push({ fare: r.fare, transportType: r.transportType })
    lookup.set(key, list)
  }
  for (const r of rows) add(`${r.fromSpotId}|${r.toSpotId}`, r)
  for (const r of rows) if (r.isBidirectional) add(`${r.toSpotId}|${r.fromSpotId}`, r)
  return lookup
}

// Only used for the very first leg (starting location -> first stop), since
// the tourist's starting point is a free map pick, not a registered spot —
// there's no route to look up, so the leg has a distance but no fare. Every
// other leg (spot -> spot) must come from a registered TransportRoute; see
// resolveLegTransport() below.
function estimateStartingLegCost(
  fromLat: number | null,
  fromLng: number | null,
  toLat: number,
  toLng: number,
  preferredTransport: TransportType | null,
  notes: string[]
): LegTransport {
  let distanceKm: number | null = null

  if (fromLat !== null && fromLng !== null) {
    distanceKm = Math.round(haversineKm(fromLat, fromLng, toLat, toLng) * 10) / 10
  }

  // Your own starting point isn't a registered destination, so there's no official fare —
  // and none is invented from the distance (#134)
  notes.push("No registered fare from your starting point to the first destination — ask the driver before the ride.")
  return { cost: 0, distanceKm, transportType: preferredTransport, fareRegistered: false, options: [] }
}

// Between two registered destinations, transportation must come from an
// admin-registered TransportRoute — never guessed by distance. A route marked
// "Use same fare for reverse route" also prices B->A, unless B->A has its own
// fare (#134). Keys are "fromId|toId", built by buildRouteLookup().
function resolveLegTransport(
  fromSpotId: string,
  toSpotId: string,
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number,
  preferredTransport: TransportType | null,
  routesByPair: RouteLookup,
  fromName: string,
  toName: string,
  notes: string[],
  missing?: MissingLeg[]
): LegTransport {
  const distanceKm = Math.round(haversineKm(fromLat, fromLng, toLat, toLng) * 10) / 10
  const candidates = routesByPair.get(`${fromSpotId}|${toSpotId}`)

  if (candidates && candidates.length > 0) {
    const options = [...candidates].sort((a, b) => a.fare - b.fare)
    const preferred = preferredTransport
      ? candidates.find((r) => r.transportType === preferredTransport)
      : undefined
    // #393: without a preferred ride, the cheapest registered fare (the same ride the Travel Guide names)
    const chosen = preferred ?? options[0]
    return { cost: chosen.fare, distanceKm, transportType: chosen.transportType, fareRegistered: true, options }
  }

  notes.push(`No registered transportation fare from "${fromName}" to "${toName}" — this leg is not included in the cost estimate.`)
  missing?.push({ fromSpotId, toSpotId, distanceKm, transportType: preferredTransport })
  return { cost: 0, distanceKm, transportType: preferredTransport, fareRegistered: false, options: [] }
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
export function parseTimeToMinutes(t: string): number | null {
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

// ─── DB: candidate activities for each chosen stop ───────────────────────────

// Candidates for a stop's "Activities" checkboxes. Activities an admin has
// explicitly linked to the destination (Activity.associatedSpotId) — the
// bookable, priced ones — come first; the destination's own tagged
// activities (the TouristSpot.activities relation, e.g. "Swimming") are
// included too as free, time-only options. Within each group, activities
// matching the chosen theme (THEME_ACTIVITY_NAMES) sort first. Returned keyed
// by spot id; nothing is selected here.
async function generateActivityRecommendations(
  chosenStops: { spot: ItinerarySpot; dayNumber: number }[],
  theme: string
): Promise<Map<string, ActivityRecommendation[]>> {
  const result = new Map<string, ActivityRecommendation[]>()
  const spotIds = [...new Set(chosenStops.map((s) => s.spot.id))]
  if (spotIds.length === 0) return result

  const activities = await prisma.activity.findMany({
    where: {
      isActive: true,
      OR: [
        { associatedSpotId: { in: spotIds } },
        { spots: { some: { id: { in: spotIds } } } },
      ],
    },
    select: {
      id: true, name: true, slug: true, description: true,
      coverImage: true, price: true, scheduleInfo: true,
      associatedSpotId: true,
      spots: { where: { id: { in: spotIds } }, select: { id: true } },
    },
    orderBy: { name: "asc" },
  })

  const themeNames = new Set((THEME_ACTIVITY_NAMES[theme] ?? []).map((n) => n.toLowerCase()))
  const rank = (a: { linked: boolean; name: string }) =>
    (a.linked ? 0 : 2) + (themeNames.has(a.name.toLowerCase()) ? 0 : 1)

  for (const stop of chosenStops) {
    if (result.has(stop.spot.id)) continue
    const forSpot = activities
      .filter((a) => a.associatedSpotId === stop.spot.id || a.spots.some((s) => s.id === stop.spot.id))
      .map((a) => ({ a, linked: a.associatedSpotId === stop.spot.id, name: a.name }))
      .sort((x, y) => rank(x) - rank(y) || x.name.localeCompare(y.name))
      .map(({ a }) => ({
        dayNumber: stop.dayNumber,
        id: a.id,
        name: a.name,
        slug: a.slug,
        description: a.description,
        coverImage: a.coverImage,
        price: a.price,
        scheduleInfo: a.scheduleInfo,
        spotId: stop.spot.id,
        spotName: stop.spot.name,
      }))
    result.set(stop.spot.id, forSpot)
  }
  return result
}

// ─── AI + DB: generate dining recommendations ────────────────────────────────

// Per-day, location- and budget-aware dining suggestions (breakfast/lunch/
// dinner for EACH day, not a single set for the whole trip) — picks the
// nearest available real DiningEstablishment to that day's destinations
// when coordinates are known, falling back to featured/rating order.
// Also returns the full per-meal candidate pool, which backs the timeline's
// "Change" control on each meal slot.
interface DiningResult {
  recommendations: DiningRecommendation[]
  options: Record<MealType, DiningRecommendation[]>
}

function groupDiningByMeal(recs: DiningRecommendation[]): Record<MealType, DiningRecommendation[]> {
  return {
    Breakfast: recs.filter((r) => r.meal === "Breakfast"),
    Lunch: recs.filter((r) => r.meal === "Lunch"),
    Dinner: recs.filter((r) => r.meal === "Dinner"),
  }
}

async function generateDiningRecommendations(
  chosenStops: { spot: ItinerarySpot; dayNumber: number }[],
  numberOfDays: number,
  groupSize: number,
  budget: number
): Promise<DiningResult> {
  const recommendations = await pickDiningRecommendations(chosenStops, numberOfDays, groupSize, budget)
  return recommendations.options
    ? { recommendations: recommendations.picked, options: recommendations.options }
    : { recommendations: recommendations.picked, options: groupDiningByMeal(recommendations.picked) }
}

async function pickDiningRecommendations(
  chosenStops: { spot: ItinerarySpot; dayNumber: number }[],
  numberOfDays: number,
  groupSize: number,
  budget: number
): Promise<{ picked: DiningRecommendation[]; options?: Record<MealType, DiningRecommendation[]> }> {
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
      images: { where: { imageType: "MENU" }, select: { url: true }, orderBy: { order: "asc" }, take: 12 },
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
      menuImages: d.images.map((i) => i.url),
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
      for (const meal of MEAL_TYPES) {
        recommendations.push(toRecommendation(pickForDaySlot(day, meal), day, meal))
      }
    }
    // dayNumber 0 = "not placed yet"; it's set when swapped into a slot.
    const options = {
      Breakfast: bySlot.Breakfast.map((d) => toRecommendation(d, 0, "Breakfast")),
      Lunch: bySlot.Lunch.map((d) => toRecommendation(d, 0, "Lunch")),
      Dinner: bySlot.Dinner.map((d) => toRecommendation(d, 0, "Dinner")),
    }
    return { picked: recommendations, options }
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
      // (Only entries whose meal is a recognised slot can be placed in the timeline.)
      return { picked: parsed.filter((d) => MEAL_TYPES.includes(d.meal)).map((d): DiningRecommendation => {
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
      }) }
    } catch {
      // fall through to hardcoded fallback
    }
  }

  // 3. Hardcoded fallback — real Naawan dining context
  return { picked: [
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
  ] }
}

// ─── DB: select an accommodation recommendation for overnight trips ──────────

// Only called when the tourist explicitly opts into an overnight stay
// (input.includeAccommodation) — day trips never get a lodging suggestion or
// its cost folded into the budget, per the capstone requirement that
// accommodation must be opt-in, not inferred from trip length alone.
//
// Returns the default pick plus one candidate per accommodation (its
// cheapest room that fits the group, else its cheapest room) for the
// timeline's "Change" control. Every returned object is priced for ONE
// night, since each check-in slot in the timeline is one night.
async function selectAccommodationRecommendation(
  budget: number,
  groupSize: number,
  numberOfNights: number
): Promise<{ chosen: AccommodationRecommendation | null; options: AccommodationRecommendation[] }> {
  if (numberOfNights <= 0) return { chosen: null, options: [] }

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
  if (candidates.length === 0) return { chosen: null, options: [] }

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

  const toNight = (c: { acc: AccWithRooms; room: RoomType }): AccommodationRecommendation => ({
    id: c.acc.id,
    name: c.acc.name,
    slug: c.acc.slug,
    shortDesc: c.acc.shortDesc,
    coverImage: c.acc.coverImage,
    address: c.acc.address,
    roomTypeName: c.room.name,
    pricePerNight: c.room.pricePerNight,
    numberOfNights: 1,
    totalCost: Math.round(c.room.pricePerNight * 100) / 100,
    amenities: c.acc.amenities.map((a) => a.name),
  })

  // One option per accommodation: its first (cheapest) room in the
  // already price-sorted pool, so the chosen default is always among them.
  const seen = new Set<string>()
  const options: AccommodationRecommendation[] = []
  for (const c of pool) {
    if (seen.has(c.acc.id)) continue
    seen.add(c.acc.id)
    options.push(toNight(c))
  }

  return { chosen: toNight(chosen), options }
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
  input: GenerateItineraryInput,
  /** Ready-Made (#318): Day 1 holds this many tourist spots when enough are available */
  opts: { firstDayStops?: number } = {}
): Promise<GeneratedItinerary> {
  const notes: string[] = []
  const groupSize = input.adultCount + input.childCount + input.seniorCount

  // When cottage is enabled, reserve a placeholder amount from the usable
  // budget *before* picking destinations, instead of only checking the total
  // against the budget after the fact — the actual cottage isn't chosen until
  // after generation, so this is a heuristic reservation, not a real price.
  const COTTAGE_BUDGET_RESERVE = 500
  // No budget set (#162: budget is an optional preference) → no spending cap on destinations
  const effectiveBudget = input.budget <= 0 ? Number.POSITIVE_INFINITY : input.includeCottage
    ? Math.max(0, input.budget - COTTAGE_BUDGET_RESERVE)
    : input.budget
  if (input.includeCottage) {
    notes.push(
      `₱${COTTAGE_BUDGET_RESERVE.toLocaleString()} reserved for your cottage add-on, leaving ₱${effectiveBudget.toLocaleString()} for destinations and transport.`
    )
  }

  // 1. Fetch relevant published spots
  let spots: ItinerarySpot[] = []
  // The four tourist-facing themes are Admin → Itinerary Themes: only the published spots the Admin
  // assigned to the theme are used — no category guessing, no fallback, no fill-ins (#213)
  const adminTheme = (DISPLAYED_THEME_VALUES as string[]).includes(input.theme)
  if (adminTheme) {
    spots = (await prisma.touristSpot.findMany({
      where: { status: "PUBLISHED", slug: { not: NAAWAN_BUS_TERMINAL_SLUG }, themes: { has: input.theme } },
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
      orderBy: [{ featured: "desc" }, { visitCount: "desc" }, { id: "asc" }],
    })) as ItinerarySpot[]
    if (spots.length === 0) throw new ThemeWithoutDestinationsError()
  }

  // Query by category/activity. COMPLETE_CIRCUIT and BUDGET_FRIENDLY have no
  // category/activity mapping (see THEME_CATEGORY_SLUGS/THEME_ACTIVITY_NAMES
  // above), so both naturally fall through to "all published spots" below.
  if (spots.length === 0 && !adminTheme) {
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

  if (spots.length === 0 && !adminTheme) {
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
  const firstDayStops = Math.max(stopsPerDay, opts.firstDayStops ?? stopsPerDay)
  const maxStops = input.numberOfDays * stopsPerDay + (firstDayStops - stopsPerDay)

  // Build the full candidate pool (theme-matched spots, supplemented with
  // other published spots if the theme alone doesn't have enough) — every
  // candidate stays available to the route-ordering loop below, rather than
  // pre-truncating to maxStops by DB order first. That pre-truncation used to
  // decide the itinerary's destinations before location was ever considered.
  let candidatePool = spots
  if (adminTheme && candidatePool.length < maxStops) {
    notes.push(`This theme has ${candidatePool.length} destination${candidatePool.length !== 1 ? "s" : ""}, so the plan uses ${candidatePool.length === 1 ? "it" : "all of them"} — no other destinations are added.`)
  }
  if (!adminTheme && candidatePool.length < maxStops) {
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
      transportType: { not: "TRICYCLE" }, // #379/#393: Tricycle is no longer a ride type
      fromSpotId: { in: routeLookupIds },
      toSpotId: { in: routeLookupIds },
    },
    select: { fromSpotId: true, toSpotId: true, transportType: true, fare: true, isBidirectional: true },
  })
  const routesByPair = buildRouteLookup(routeRows)
  const missingLegs: MissingLeg[] = []

  // 3. Build the route stop by stop — nearest-neighbor from the current
  // position, filtered by what's actually feasible (open at the estimated
  // arrival time, and affordable), rather than picking all destinations
  // first from a fixed DB order and arranging them arbitrarily. After each
  // pick, the chosen spot becomes the new "current location" for the next
  // evaluation, so the route doesn't backtrack to the original starting
  // point or jump between far-apart destinations when a closer, suitable
  // option is available.
  // The per-stop visit length and the day's time cursor follow the same rules
  // as the final timeline (see itinerary-timeline.ts): each day starts after
  // any check-out and breakfast, and lunch is slotted after the mid-day stop —
  // so the opening-hours check below sees the arrival times the tourist will
  // actually be shown, not a meal-less approximation.
  const stopDuration = baseStopDurationMinutes(input.pace)
  const includeMeals = input.includeMeals ?? false
  // A trip starting later today (#407): Day 1 begins now and only takes what fits before the day ends
  const dayOneStart = firstDayStart(input.startDate, await manilaNow())
  const includeAccommodation = input.includeAccommodation ?? false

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
    transportType: TransportType | null
    fareRegistered: boolean
    fromPoint: { lat: number; lng: number } | null
    rideOptions: RideOption[]
  }[] = []

  // Departing from the Naawan Bus Terminal (no custom pin) means the first
  // leg can be priced from a real registered route, same as every other leg.
  // A custom pin isn't a registered TouristSpot, so its first leg has no
  // route to look up and falls back to a distance estimate instead.
  const startedFromHub = startsAtHub(input.startingLat, input.startingLng, hubSpot)

  let curLat = input.startingLat ?? hubSpot?.lat ?? null
  let curLng = input.startingLng ?? hubSpot?.lng ?? null
  let curSpotId: string | null = null
  let curSpotName = hubSpot?.name ?? input.startingLocation
  let runningCost = 0
  let skippedForHours = 0
  let skippedForBudget = 0

  // Places up to `slotLimit` stops on `day` with lunch after slot
  // `lunchAfterSlot` (1-based), returning how many were placed.
  const placeDay = (day: number, slotLimit: number, lunchAfterSlot: number): number => {
    let placed = 0
    let dayTime = firstStopCursor(includeAccommodation && day > 1, includeMeals, day === 1 ? dayOneStart : null)
    for (let slot = 1; slot <= slotLimit; slot++) {
      if (chosenStops.length >= maxStops || remaining.size === 0) break
      if (day === 1 && dayOneStart && toMinutes(dayTime) + stopDuration > DAY_END_MINUTES) break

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
      let transportType: TransportType | null = null
      let fareRegistered = false
      let rideOptions: RideOption[] = []
      const transportFromLabel = curSpotName
      const fromPoint = !curSpotId && startedFromHub && hubSpot ? { lat: hubSpot.lat, lng: hubSpot.lng } : curLat != null && curLng != null ? { lat: curLat, lng: curLng } : null
      if (!input.hasOwnVehicle) {
        const result = curSpotId
          ? resolveLegTransport(
              curSpotId, best.id, curLat!, curLng!, best.lat, best.lng,
              preferredTransport, routesByPair, curSpotName, best.name, notes, missingLegs
            )
          : startedFromHub && hubSpot
            ? resolveLegTransport(
                hubSpot.id, best.id, hubSpot.lat, hubSpot.lng, best.lat, best.lng,
                preferredTransport, routesByPair, hubSpot.name, best.name, notes, missingLegs
              )
            : estimateStartingLegCost(curLat, curLng, best.lat, best.lng, preferredTransport, notes)
        transportCost = result.cost
        distanceKm = result.distanceKm
        transportType = result.transportType
        fareRegistered = result.fareRegistered
        rideOptions = result.options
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
        transportType,
        fareRegistered,
        fromPoint,
        rideOptions,
      })

      dayTime = addMinutes(dayTime, stopDuration + TRAVEL_BUFFER_MINUTES)
      if (includeMeals && slot === lunchAfterSlot) dayTime = cursorAfterLunch(dayTime)
      curLat = best.lat
      curLng = best.lng
      curSpotId = best.id
      curSpotName = best.name
      placed++
    }
    return placed
  }

  for (let day = 1; day <= input.numberOfDays; day++) {
    if (chosenStops.length >= maxStops || remaining.size === 0) break
    // The timeline slots lunch by the day's *actual* stop count. If the day
    // ends short and that moves lunch, rebuild it with lunch where the
    // timeline will put it, so opening hours are checked at the real times.
    const start: {
      remaining: typeof remaining; runningCost: number; skippedForHours: number; skippedForBudget: number
      curLat: number | null; curLng: number | null; curSpotId: string | null; curSpotName: string
      chosen: number; notes: number
    } = {
      remaining: new Map(remaining), runningCost, skippedForHours, skippedForBudget,
      curLat, curLng, curSpotId, curSpotName, chosen: chosenStops.length, notes: notes.length,
    }
    let planned = day === 1 ? firstDayStops : stopsPerDay
    for (;;) {
      const placed = placeDay(day, planned, lunchAfterStopIndex(planned) + 1)
      if (!includeMeals || placed === 0 || lunchAfterStopIndex(placed) === lunchAfterStopIndex(planned)) break
      remaining.clear()
      for (const [k, v] of start.remaining) remaining.set(k, v)
      ;({ runningCost, skippedForHours, skippedForBudget, curLat, curLng, curSpotId, curSpotName } = start)
      chosenStops.length = start.chosen
      notes.length = start.notes
      planned = placed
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

  // 4b. Candidate activities per stop — offered as checkboxes on each stop,
  // none selected by default (so they add no cost or time until chosen).
  const activitiesBySpot = await generateActivityRecommendations(
    chosenStops.map((s) => ({ spot: s.spot, dayNumber: s.dayNumber })),
    input.theme
  )

  const stopsByDay = new Map<number, GeneratedStop[]>()
  for (const cs of chosenStops) {
    const stop = applyActivitySelection(
      {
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
        transportTypeFromPrevious: cs.transportType,
        fareRegistered: cs.fareRegistered,
        fromPoint: cs.fromPoint,
        rideOptions: cs.rideOptions,
        notes: aiNotes[cs.spot.name] ?? cs.spot.travelTips ?? null,
        availableCottages: cottagesBySpotId[cs.spot.id] ?? [],
        availableActivities: activitiesBySpot.get(cs.spot.id) ?? [],
        selectedActivityIds: [],
        activityCost: 0,
      },
      [],
      groupSize,
      stopDuration
    )
    const list = stopsByDay.get(cs.dayNumber) ?? []
    list.push(stop)
    stopsByDay.set(cs.dayNumber, list)
  }

  // 5. Interleave meals (breakfast / lunch after the mid-day stop / dinner)
  // and, for overnight trips, check-in/check-out into one timeline per day.
  // Meal and accommodation estimates count toward the budget (7.4 requires
  // all cost types to be included); they're estimates, not confirmed charges.
  const { days, diningOptions, accommodationOptions } = await assembleTimeline({
    numberOfDays: input.numberOfDays,
    groupSize,
    budget: input.budget,
    includeMeals,
    includeAccommodation,
    stopsByDay,
    notes,
    firstDayStart: dayOneStart,
  })

  if (input.hasOwnVehicle) {
    notes.push("Transport costs excluded — tourist has own vehicle.")
  }

  // 6. Totals and budget status, all derived from the timeline. Cottage is
  // user-selected client-side, not pre-included.
  const totals = computeTimelineTotals(days, groupSize, input.budget)

  if (totals.budgetStatus === "OVER_BUDGET") {
    notes.push(
      `Total estimated cost (₱${totals.totalEstimatedCost.toLocaleString()}) exceeds your budget of ₱${input.budget.toLocaleString()}.`
    )
  }

  const selectedCount = chosenStops.length
  if (selectedCount < Math.min(maxStops, candidatePool.length)) {
    notes.push(`Fit ${selectedCount} of your planned ${Math.min(maxStops, candidatePool.length)} destinations based on distance, opening hours, and budget.`)
  } else if (selectedCount < candidatePool.length) {
    notes.push(`Showing ${selectedCount} of ${candidatePool.length} available destinations based on your pace and days.`)
  }

  const originTravelGuide = await fetchOriginTravelGuide(input.originCity)
  // Legs into the stops actually in the plan go to "Routes Needing Fare Information" (#134)
  const planned = new Set(chosenStops.map((cs) => cs.spot.id))
  await recordMissingFareRoutes(missingLegs.filter((l) => planned.has(l.toSpotId)))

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
    includeAccommodation,
    ...totals,
    otherExpenses: OTHER_EXPENSES,
    generationNotes: notes,
    days,
    status: "DRAFT",
    diningOptions,
    accommodationOptions,
    originTravelGuide,
  }
}

/**
 * The tourist's chosen origin city may have more than one Travel Guide
 * (e.g. "By Air" vs. "By Sea + Land") — picks one to embed rather than
 * showing every option inline. Prefers whichever has the most steps (the
 * most fully filled-in guide), falling back to the first active one.
 */
async function fetchOriginTravelGuide(originCity: string | undefined): Promise<OriginTravelGuide | null> {
  // Planning is Naawan-only: outside-city travel guides are no longer attached (Revision Report v3 §4.3)
  void originCity
  return null
}

// ─── Shared: assemble the per-day timeline ───────────────────────────────────

/**
 * #334: each stop carries only the instructions the Admin saved in its spot's active Travel Guide —
 * nothing is written by the system. A guide made in the editor keeps one list of instructions (one per
 * line); an older guide has one instruction per ride.
 */
async function attachTravelInstructions(stops: GeneratedStop[]) {
  const ids = [...new Set(stops.map((s) => s.spot.id))]
  if (!ids.length) return
  const guides = await prisma.spotTravelGuide.findMany({
    where: { spotId: { in: ids }, isActive: true },
    select: { spotId: true, steps: { select: { transportType: true, instruction: true, boardingLocation: true, dropOffLocation: true, fareRouteId: true, fare: true }, orderBy: { order: "asc" } } },
  })
  const bySpot = new Map(guides.map((g) => [g.spotId, travelInstructionsOf(g.steps)]))
  for (const s of stops) s.travelInstructions = bySpot.get(s.spot.id) ?? []
}

export function travelInstructionsOf(rows: GuideRow[]): string[] {
  const shape = guideShape(rows)
  const lines = shape.kind === "options" ? shape.instructions : rows.flatMap((r) => r.instruction.split("\n"))
  return [...new Set(lines.map((l) => l.trim()).filter(Boolean))]
}

const OTHER_EXPENSES = { parking: 100, souvenirs: 120, contingency: 100, total: 320 }

/** Reference spend (₱ per person per day) for price hints when the tourist set no budget (#162). */
const TYPICAL_DAILY_SPEND_PER_PERSON = 1500

interface AssembleTimelineInput {
  numberOfDays: number
  groupSize: number
  budget: number
  includeMeals: boolean
  includeAccommodation: boolean
  /** Stops per day, in visiting order, with their activity selection applied. */
  stopsByDay: Map<number, GeneratedStop[]>
  /** The tourist's chosen restaurant per meal slot (from the "Change" control). */
  mealSelections?: { dayNumber: number; meal: MealType; diningId: string }[]
  /** The tourist's chosen accommodation per night (night N = after day N). */
  accommodationSelections?: { afterDayNumber: number; accommodationId: string }[]
  notes: string[]
  /** A trip starting later today (#407): when Day 1 starts */
  firstDayStart?: string | null
}

// Picks the default restaurant for every meal slot and the default stay for
// every night (the existing location/budget-aware selection), applies any
// choices the tourist made from the candidate pools, then lays out and times
// each day. Selections that no longer resolve (e.g. a restaurant that's since
// been made unavailable) quietly fall back to the default for that slot.
async function assembleTimeline(
  a: AssembleTimelineInput
): Promise<Pick<GeneratedItinerary, "days" | "diningOptions" | "accommodationOptions">> {
  await attachTravelInstructions([...a.stopsByDay.values()].flat())
  // Dining price hints and the lodging pick need a spending level; without a budget use a typical one
  const budget = a.budget > 0 ? a.budget : TYPICAL_DAILY_SPEND_PER_PERSON * a.numberOfDays * Math.max(1, a.groupSize)
  const stopList = [...a.stopsByDay.values()].flat()

  let diningOptions: Record<MealType, DiningRecommendation[]> = { Breakfast: [], Lunch: [], Dinner: [] }
  const mealsByDay = new Map<number, Partial<Record<MealType, DiningRecommendation>>>()
  if (a.includeMeals) {
    const dining = await generateDiningRecommendations(
      stopList.map((s) => ({ spot: s.spot, dayNumber: s.dayNumber })),
      a.numberOfDays,
      a.groupSize,
      budget
    )
    diningOptions = dining.options
    const setMeal = (dayNumber: number, rec: DiningRecommendation) => {
      if (dayNumber < 1 || dayNumber > a.numberOfDays) return
      const slots = mealsByDay.get(dayNumber) ?? {}
      slots[rec.meal] = { ...rec, dayNumber }
      mealsByDay.set(dayNumber, slots)
    }
    for (const rec of dining.recommendations) setMeal(rec.dayNumber, rec)
    for (const sel of a.mealSelections ?? []) {
      const alt = diningOptions[sel.meal]?.find((o) => o.diningId != null && o.diningId === sel.diningId)
      if (alt) setMeal(sel.dayNumber, alt)
    }
  }

  let accommodationOptions: AccommodationRecommendation[] = []
  const accommodationByNight = new Map<number, AccommodationRecommendation>()
  if (a.includeAccommodation) {
    const nights = accommodationNights(a.numberOfDays)
    const acc = await selectAccommodationRecommendation(budget, a.groupSize, nights.length)
    accommodationOptions = acc.options
    if (acc.chosen) {
      for (const n of nights) accommodationByNight.set(n, acc.chosen)
      for (const sel of a.accommodationSelections ?? []) {
        const alt = acc.options.find((o) => o.id === sel.accommodationId)
        if (alt && accommodationByNight.has(sel.afterDayNumber)) accommodationByNight.set(sel.afterDayNumber, alt)
      }
    } else {
      a.notes.push("No published accommodation currently fits — accommodation cost was not added to your budget.")
    }
  }

  const days = buildTimeline({
    numberOfDays: a.numberOfDays,
    stopsByDay: a.stopsByDay,
    mealsByDay,
    accommodationByNight,
    firstDayStart: a.firstDayStart,
  })

  // Times are final only once meals/stays/activities are interleaved, so the
  // opening-hours sanity check runs against the timeline itself.
  for (const day of days) {
    for (const e of day.timeline) {
      if (e.type === "STOP" && !isOpenAt(e.stop.spot, e.stop.estimatedArrivalTime)) {
        a.notes.push(`"${e.stop.spot.name}" may be closed at its estimated arrival time (${e.stop.estimatedArrivalTime}) on Day ${day.dayNumber} — you may want to reorder it.`)
      }
    }
  }

  return { days, diningOptions, accommodationOptions }
}

// ─── Recalculate an edited itinerary ─────────────────────────────────────────

// Published spots not tied to the Naawan Bus Terminal hub row — the picker
// a tourist uses to add a destination to an in-progress edit.
/**
 * Tourist spots for "Create Your Own Itinerary" (Revision Report v3 §4.2 Step 2),
 * with coordinates for Optimize Route and the bus terminal as the default start.
 */
export async function getCustomPlanSpotOptions() {
  const [spots, hub] = await Promise.all([
    prisma.touristSpot.findMany({
      where: { status: "PUBLISHED", slug: { not: NAAWAN_BUS_TERMINAL_SLUG } },
      select: {
        id: true, name: true, slug: true, shortDesc: true, coverImage: true, barangay: true,
        lat: true, lng: true, adultFee: true, entryFee: true, rating: true,
        category: { select: { name: true, color: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.touristSpot.findUnique({ where: { slug: NAAWAN_BUS_TERMINAL_SLUG }, select: { lat: true, lng: true } }),
  ])
  return { spots, hub }
}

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

// Re-prices and re-times the tourist's current draft exactly as it stands:
// their stop order (never re-optimized here), each stop's selected
// activities, and the restaurant/stay they picked for each meal/night slot.
// Every later entry's time, every total, and the budget status cascade from
// those choices via the same timeline rules generation uses.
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
    where: { isActive: true, transportType: { not: "TRICYCLE" }, fromSpotId: { in: routeLookupIds }, toSpotId: { in: routeLookupIds } },
    select: { fromSpotId: true, toSpotId: true, transportType: true, fare: true, isBidirectional: true },
  })
  const routesByPair = buildRouteLookup(routeRows)
  const missingLegs: MissingLeg[] = []

  const stopDuration = baseStopDurationMinutes(tripDetails.pace)
  const preferredTransport = (tripDetails.preferredTransport as TransportType | undefined) ?? null
  const startedFromHub = startsAtHub(tripDetails.startingLat, tripDetails.startingLng, hubSpot)

  const byDay = new Map<number, typeof arrangement>()
  for (const a of [...arrangement].sort((x, y) => x.order - y.order)) {
    if (!spotsById.has(a.spotId)) continue // defensively skip ids that no longer resolve to a spot
    if (a.dayNumber > tripDetails.numberOfDays) continue // outside the trip — can't be placed in the timeline
    const list = byDay.get(a.dayNumber) ?? []
    list.push(a)
    byDay.set(a.dayNumber, list)
  }

  const activitiesBySpot = await generateActivityRecommendations(
    [...byDay.entries()].flatMap(([dayNumber, items]) => items.map((i) => ({ spot: spotsById.get(i.spotId)!, dayNumber }))),
    tripDetails.theme
  )

  // The route continues from wherever the previous day ended, exactly like
  // generateItinerary() — so editing one day never silently re-prices the
  // first leg of an untouched later day.
  let curLat = tripDetails.startingLat ?? hubSpot?.lat ?? null
  let curLng = tripDetails.startingLng ?? hubSpot?.lng ?? null
  let curSpotId: string | null = null
  let curSpotName = hubSpot?.name ?? tripDetails.startingLocation

  const stopsByDay = new Map<number, GeneratedStop[]>()
  for (const day of [...byDay.keys()].sort((a, b) => a - b)) {
    const dayStops: GeneratedStop[] = []
    byDay.get(day)!.forEach((item, idx) => {
      const spot = spotsById.get(item.spotId)!

      const fees = resolveEntranceFees(spot, schedulesBySpotId.get(spot.id), generatedAt)
      const entrance =
        fees.adultFeeVal * tripDetails.adultCount + fees.childFeeVal * tripDetails.childCount + fees.seniorFeeVal * tripDetails.seniorCount

      let transportCost = 0
      let distanceKm: number | null = null
      let transportType: TransportType | null = null
      let fareRegistered = false
      let rideOptions: RideOption[] = []
      const transportFromLabel = curSpotName
      const fromPoint = !curSpotId && startedFromHub && hubSpot ? { lat: hubSpot.lat, lng: hubSpot.lng } : curLat != null && curLng != null ? { lat: curLat, lng: curLng } : null
      if (!tripDetails.hasOwnVehicle) {
        const result = curSpotId
          ? resolveLegTransport(curSpotId, spot.id, curLat!, curLng!, spot.lat, spot.lng, preferredTransport, routesByPair, curSpotName, spot.name, notes, missingLegs)
          : startedFromHub && hubSpot
            ? resolveLegTransport(hubSpot.id, spot.id, hubSpot.lat, hubSpot.lng, spot.lat, spot.lng, preferredTransport, routesByPair, hubSpot.name, spot.name, notes, missingLegs)
            : estimateStartingLegCost(curLat, curLng, spot.lat, spot.lng, preferredTransport, notes)
        transportCost = result.cost
        distanceKm = result.distanceKm
        transportType = result.transportType
        fareRegistered = result.fareRegistered
        rideOptions = result.options
      } else {
        distanceKm = curLat != null && curLng != null ? Math.round(haversineKm(curLat, curLng, spot.lat, spot.lng) * 10) / 10 : null
      }

      dayStops.push(
        applyActivitySelection(
          {
            spot,
            dayNumber: day,
            order: idx + 1,
            estimatedArrivalTime: "", // set by the timeline builder
            fixedArrivalTime: item.arrivalTime ?? null,
            customDurationMinutes: item.durationMinutes ?? null,
            estimatedDurationMinutes: stopDuration,
            entranceCost: entrance,
            adultFeeApplied: fees.adultFeeVal,
            childFeeApplied: fees.childFeeVal,
            seniorFeeApplied: fees.seniorFeeVal,
            transportCostFromPrevious: transportCost,
            transportFromLabel,
            distanceFromPreviousKm: distanceKm,
            transportTypeFromPrevious: transportType,
            fareRegistered,
            fromPoint,
            rideOptions,
            // Keep the tip the tourist was already shown (e.g. the AI tip from
            // generation) instead of swapping it out on every edit.
            notes: item.notes ?? spot.travelTips ?? null,
            availableCottages: cottagesBySpotId[spot.id] ?? [],
            availableActivities: activitiesBySpot.get(spot.id) ?? [],
            selectedActivityIds: [],
            activityCost: 0,
          },
          item.selectedActivityIds ?? [],
          groupSize,
          item.durationMinutes ?? stopDuration
        )
      )

      curLat = spot.lat
      curLng = spot.lng
      curSpotId = spot.id
      curSpotName = spot.name
    })
    stopsByDay.set(day, dayStops)
  }

  const includeMeals = tripDetails.includeMeals ?? false
  const includeAccommodation = tripDetails.includeAccommodation ?? false
  const { days, diningOptions, accommodationOptions } = await assembleTimeline({
    numberOfDays: tripDetails.numberOfDays,
    groupSize,
    budget: tripDetails.budget,
    includeMeals,
    includeAccommodation,
    stopsByDay,
    // A trip starting later today begins now, not at 7:00 AM (#407)
    firstDayStart: firstDayStart(tripDetails.startDate, await manilaNow()),
    mealSelections: input.mealSelections,
    accommodationSelections: input.accommodationSelections,
    notes,
  })

  if (tripDetails.hasOwnVehicle) {
    notes.push("Transport costs excluded — tourist has own vehicle.")
  }

  const totals = computeTimelineTotals(days, groupSize, tripDetails.budget)
  await recordMissingFareRoutes(missingLegs)

  if (totals.budgetStatus === "OVER_BUDGET") {
    notes.push(
      `Total estimated cost (₱${totals.totalEstimatedCost.toLocaleString()}) exceeds your budget of ₱${tripDetails.budget.toLocaleString()}.`
    )
  }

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
    includeAccommodation,
    ...totals,
    otherExpenses: OTHER_EXPENSES,
    generationNotes: notes,
    days,
    // Edits only ever happen on a draft.
    status: "DRAFT",
    diningOptions,
    accommodationOptions,
    originTravelGuide: await fetchOriginTravelGuide(tripDetails.originCity),
  }
}

// ─── Fetch public itinerary ───────────────────────────────────────────────────

export async function getPublicItinerary(idOrToken: string) {
  const itinerary = await prisma.itinerary.findFirst({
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
      originCity: true,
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
      savedMeals: true,
      savedAccommodation: true,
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
          selectedActivityIds: true,
          activityCost: true,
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
  if (!itinerary) return null

  // Resolve the selected activities' names for display. An activity deleted
  // since saving simply drops out of the list (its cost stays in activityCost).
  const activityIds = [...new Set(itinerary.stops.flatMap((s) => s.selectedActivityIds))]
  const activities = activityIds.length
    ? await prisma.activity.findMany({
        where: { id: { in: activityIds } },
        select: { id: true, name: true, slug: true },
      })
    : []
  const activityById = new Map(activities.map((a) => [a.id, a]))

  // Re-fetched fresh rather than snapshotted — this is purely informational
  // (not a cost), so a shared itinerary should reflect the city's *current*
  // Travel Guide rather than a frozen copy from when it was saved.
  const originTravelGuide = await fetchOriginTravelGuide(itinerary.originCity ?? undefined)

  const { savedMeals, savedAccommodation, ...rest } = itinerary
  return {
    ...rest,
    originTravelGuide,
    stops: itinerary.stops.map((s) => ({
      ...s,
      selectedActivities: s.selectedActivityIds.flatMap((id) => {
        const a = activityById.get(id)
        return a ? [a] : []
      }),
    })),
    // Itineraries saved before the timeline existed have null here and
    // render as stops-only, exactly as before.
    savedMeals: parseSnapshot(savedMealSchema, savedMeals),
    savedAccommodation: parseSnapshot(savedAccommodationSchema, savedAccommodation),
    totalActivityCost: Math.round(itinerary.stops.reduce((sum, s) => sum + s.activityCost, 0) * 100) / 100,
  }
}

// Stored JSON is validated item by item, so one malformed entry can't take
// down the whole public page.
function parseSnapshot<T>(schema: { safeParse: (v: unknown) => { success: true; data: T } | { success: false } }, value: unknown): T[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    const parsed = schema.safeParse(item)
    return parsed.success ? [parsed.data] : []
  })
}

/**
 * Same-day check (#407): a trip can't start on a date that has passed, and one starting today must fit
 * what's left of the day — every Day 1 destination after now, within its opening hours, done by 6:00 PM.
 * Returns the message to show, or null when the plan is fine.
 */
export function sameDayProblem(it: Pick<GeneratedItinerary, "startDate" | "days">, now: ManilaNow): string | null {
  const start = String(it.startDate).slice(0, 10)
  if (start < now.date) return PAST_DATE_MESSAGE
  if (start !== now.date) return null
  const day1 = it.days.find((d) => d.dayNumber === 1)
  const stops = day1 ? day1.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop] : [])) : []
  if (!stops.length) return SAME_DAY_MESSAGE
  for (const s of stops) {
    const at = parseTimeToMinutes(s.estimatedArrivalTime)
    if (at == null) continue
    const end = at + s.estimatedDurationMinutes
    const closes = s.spot.closingTime ? parseTimeToMinutes(s.spot.closingTime) : null
    const opens = s.spot.openingTime ? parseTimeToMinutes(s.spot.openingTime) : null
    const overnight = opens != null && closes != null && closes <= opens
    if (at < now.minutes || end > DAY_END_MINUTES || (closes != null && !overnight && end > closes)) return SAME_DAY_MESSAGE
  }
  return null
}
