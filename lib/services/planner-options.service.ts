import { prisma } from "@/lib/db/prisma"
import { DISPLAYED_THEME_VALUES, THEMES, type ThemeValue } from "@/lib/constants/itinerary-themes"
import { NAAWAN_BUS_TERMINAL_SLUG } from "@/lib/services/itinerary.service"
import { NAAWAN_PRESET_LOCATIONS } from "@/lib/utils/geo"
import type { GenerateItineraryInput } from "@/lib/validations/itinerary.schema"
import type { ItineraryTheme, TransportType } from "@prisma/client"

// What the unified Plan My Itinerary pop-up shows (#162): the Admin-managed themes with a photo
// from their own destinations, and every published tourist spot to choose from.

/** Category pictures for the theme cards (public/themes; replace a file to change its picture) (#212) */
const THEME_IMAGES: Partial<Record<ThemeValue, string>> = {
  COMPLETE_CIRCUIT: "/themes/complete-tourism-circuit.jpg",
  MOUNTAIN_ADVENTURE: "/themes/mountain-adventure.jpg",
  RELAXATION_WELLNESS: "/themes/relaxation-wellness.jpg",
  NATURE_WATERFALLS: "/themes/nature-waterfalls.jpg",
}

export interface PlannerTheme {
  value: ThemeValue
  label: string
  desc: string
  color: string
  image: string | null
  destinationCount: number
}

export interface PlannerSpot {
  id: string
  name: string
  slug: string
  shortDesc: string
  coverImage: string | null
  barangay: string | null
  rating: number
  adultFee: number | null
  entryFee: number | null
  category: { name: string; color: string } | null
  lat: number
  lng: number
  /** Admin → Itinerary Themes this spot is assigned to (#216) */
  themes: string[]
}

/** A stay to offer in Preferences when staying overnight (#216) */
export interface PlannerStay {
  id: string
  name: string
  barangay: string | null
  coverImage: string | null
  room: { name: string; capacity: number; pricePerNight: number } | null
}

/** Public ride types with at least one active fare route (#215); Walking and Own Vehicle are separate modes. */
export async function getActiveRideTypes(): Promise<Exclude<TransportType, "WALKING">[]> {
  // #379: Tricycle is no longer offered as a ride type
  const rows = await prisma.transportRoute.findMany({ where: { isActive: true, transportType: { notIn: ["WALKING", "TRICYCLE"] } }, select: { transportType: true }, distinct: ["transportType"] })
  const order: TransportType[] = ["HABAL_HABAL", "BAJAJ", "MOTORCYCLE", "JEEPNEY", "VAN"]
  return rows.map((r) => r.transportType as Exclude<TransportType, "WALKING">).sort((a, b) => order.indexOf(a) - order.indexOf(b))
}

/**
 * Keeps the tourist's preferred ride only if it's a registered, active ride type (#215); otherwise
 * the plan uses whatever is registered for each leg. Walking is a separate mode and always allowed.
 */
export async function withRegisteredRide<T extends { preferredTransport?: TransportType | null }>(trip: T): Promise<T> {
  const pt = trip.preferredTransport
  if (!pt || pt === "WALKING") return trip
  const active = await getActiveRideTypes()
  return (active as TransportType[]).includes(pt) ? trip : { ...trip, preferredTransport: undefined }
}

export async function getPlannerOptions(): Promise<{ themes: PlannerTheme[]; spots: PlannerSpot[]; rideTypes: Exclude<TransportType, "WALKING">[]; stays: PlannerStay[] }> {
  const [rideTypes, stays] = await Promise.all([
    getActiveRideTypes(),
    prisma.accommodation.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, name: true, barangay: true, coverImage: true, roomTypes: { select: { name: true, capacity: true, pricePerNight: true } } },
      orderBy: [{ featured: "desc" }, { rating: "desc" }, { name: "asc" }],
    }),
  ])
  const spots = await prisma.touristSpot.findMany({
    where: { status: "PUBLISHED", slug: { not: NAAWAN_BUS_TERMINAL_SLUG } },
    select: {
      id: true, name: true, slug: true, shortDesc: true, coverImage: true, barangay: true, rating: true,
      adultFee: true, entryFee: true, themes: true, featured: true, lat: true, lng: true,
      category: { select: { name: true, color: true } },
    },
    orderBy: [{ featured: "desc" }, { rating: "desc" }, { name: "asc" }],
  })
  const themes = DISPLAYED_THEME_VALUES.map((value) => {
    const meta = THEMES.find((t) => t.value === value)!
    // Only the destinations the Admin assigned to the theme (#213)
    const members = spots.filter((s) => s.themes.includes(value as ItineraryTheme))
    return {
      value, label: meta.label, desc: meta.desc, color: meta.color,
      // A neutral picture of the theme itself, not one establishment's photo (#212)
      image: THEME_IMAGES[value] ?? null,
      destinationCount: members.length,
    }
  }) // themes without destinations stay listed, with a message, instead of being filled from elsewhere (#213)
  return {
    themes,
    rideTypes,
    spots: spots.map((s) => ({
      id: s.id, name: s.name, slug: s.slug, shortDesc: s.shortDesc, coverImage: s.coverImage, barangay: s.barangay,
      rating: s.rating, adultFee: s.adultFee, entryFee: s.entryFee, category: s.category,
      lat: s.lat, lng: s.lng, themes: s.themes as string[],
    })),
    stays: stays.map((a) => {
      const room = [...a.roomTypes].sort((x, y) => x.pricePerNight - y.pricePerNight)[0]
      return { id: a.id, name: a.name, barangay: a.barangay, coverImage: a.coverImage, room: room ? { name: room.name, capacity: room.capacity, pricePerNight: room.pricePerNight } : null }
    }),
  }
}


const BUS_TERMINAL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "bus-terminal")!

/** Philippine date today, "YYYY-MM-DD". */
export function todayInNaawan() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date())
}

/**
 * A ready-made theme's default trip: a 1-day trip for one traveler from Naawan Bus Terminal, no budget set,
 * with nearby meal recommendations (#408) — suggestions only, never added to the trip cost.
 */
export function readyMadeTripDetails(theme: ThemeValue): GenerateItineraryInput {
  return {
    theme,
    startDate: todayInNaawan(),
    startingLocation: BUS_TERMINAL.label,
    startingLat: BUS_TERMINAL.lat,
    startingLng: BUS_TERMINAL.lng,
    numberOfDays: 1,
    adultCount: 1, childCount: 0, seniorCount: 0,
    budget: 0,
    includeMeals: true, includeCottage: false, includeAccommodation: false,
    pace: "BALANCED",
    hasOwnVehicle: false,
  }
}
