/**
 * Sample saved itineraries for the demo database (#168), made by the app's own itinerary
 * generator so entrance fees, fares and totals match what the planner calculates.
 * Run by scripts/seed-demo.ts with DATABASE_URL pointing at the demo database.
 */
const DEMO_REF = "egnqrzzktcngwmxskngx"
const PROD_REF = "kwevwqvplcppriesgajo"
const url = process.env.DATABASE_URL ?? ""
if (!url.includes(DEMO_REF) || url.includes(PROD_REF)) {
  console.error("Refusing: DATABASE_URL must point at the demo database.")
  process.exit(1)
}

type Theme = "COMPLETE_CIRCUIT" | "NATURE_WATERFALLS" | "MOUNTAIN_ADVENTURE" | "RELAXATION_WELLNESS" | "FOOD_LOCAL" | "FAMILY_FRIENDLY" | "BUDGET_FRIENDLY"

// Realistic trips: who travels, how long, how much they bring
const PLANS: { name: string; theme: Theme; days: number; adults: number; children: number; seniors: number; budget: number; pace: "RELAXED" | "BALANCED" | "PACKED"; meals: boolean; stay: boolean; daysAgo: number }[] = [
  { name: "Family Day at the Beach", theme: "FAMILY_FRIENDLY", days: 1, adults: 2, children: 2, seniors: 1, budget: 3000, pace: "RELAXED", meals: true, stay: false, daysAgo: 300 },
  { name: "Waterfalls Weekend", theme: "NATURE_WATERFALLS", days: 2, adults: 4, children: 0, seniors: 0, budget: 6000, pace: "BALANCED", meals: true, stay: true, daysAgo: 250 },
  { name: "Elson's Peak Hike", theme: "MOUNTAIN_ADVENTURE", days: 1, adults: 3, children: 0, seniors: 0, budget: 2000, pace: "PACKED", meals: false, stay: false, daysAgo: 220 },
  { name: "Summer Barkada Trip", theme: "COMPLETE_CIRCUIT", days: 3, adults: 6, children: 0, seniors: 0, budget: 12000, pace: "BALANCED", meals: true, stay: true, daysAgo: 200 },
  { name: "Quiet Resort Getaway", theme: "RELAXATION_WELLNESS", days: 2, adults: 2, children: 0, seniors: 0, budget: 7000, pace: "RELAXED", meals: true, stay: true, daysAgo: 180 },
  { name: "Student Budget Tour", theme: "BUDGET_FRIENDLY", days: 1, adults: 5, children: 0, seniors: 0, budget: 1500, pace: "PACKED", meals: false, stay: false, daysAgo: 150 },
  { name: "Grandparents' Day Out", theme: "FAMILY_FRIENDLY", days: 1, adults: 2, children: 1, seniors: 2, budget: 2500, pace: "RELAXED", meals: true, stay: false, daysAgo: 120 },
  { name: "Food and Town Walk", theme: "FOOD_LOCAL", days: 1, adults: 2, children: 0, seniors: 0, budget: 1800, pace: "BALANCED", meals: true, stay: false, daysAgo: 90 },
  { name: "Christmas Family Reunion", theme: "COMPLETE_CIRCUIT", days: 2, adults: 8, children: 4, seniors: 2, budget: 20000, pace: "RELAXED", meals: true, stay: true, daysAgo: 330 },
  { name: "Team Building at Naawan", theme: "COMPLETE_CIRCUIT", days: 1, adults: 15, children: 0, seniors: 0, budget: 15000, pace: "BALANCED", meals: true, stay: false, daysAgo: 60 },
  { name: "Tight Budget Weekend", theme: "NATURE_WATERFALLS", days: 2, adults: 4, children: 2, seniors: 0, budget: 1200, pace: "BALANCED", meals: true, stay: true, daysAgo: 30 }, // over budget on purpose
  { name: "Mountain and Spring Loop", theme: "MOUNTAIN_ADVENTURE", days: 2, adults: 2, children: 0, seniors: 0, budget: 4000, pace: "BALANCED", meals: false, stay: true, daysAgo: 14 },
]

async function main() {
  const { prisma } = await import("@/lib/db/prisma")
  const { generateItinerary } = await import("@/lib/services/itinerary.service")
  await prisma.itinerary.deleteMany({})
  let n = 0
  for (const p of PLANS) {
    const start = new Date(); start.setDate(start.getDate() - p.daysAgo); start.setHours(0, 0, 0, 0)
    const g = await generateItinerary({
      startDate: start.toISOString().slice(0, 10),
      startingLocation: "Naawan Bus Terminal", startingLat: 8.4335, startingLng: 124.2925,
      numberOfDays: p.days, adultCount: p.adults, childCount: p.children, seniorCount: p.seniors,
      budget: p.budget, includeMeals: p.meals, includeCottage: false, includeAccommodation: p.stay,
      pace: p.pace, hasOwnVehicle: false, theme: p.theme,
    } as Parameters<typeof generateItinerary>[0])
    const stops = g.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop] : [])))
    if (stops.length === 0) { console.log(`  skipped "${p.name}" (no destinations fit)`); continue }
    const end = new Date(start); end.setDate(end.getDate() + p.days - 1)
    const created = new Date(start); created.setDate(created.getDate() - 7)
    await prisma.itinerary.create({
      data: {
        name: p.name, theme: p.theme, startDate: start, endDate: end, startingLocation: "Naawan Bus Terminal",
        numberOfDays: p.days, groupSize: g.groupSize, adultCount: p.adults, childCount: p.children, seniorCount: p.seniors,
        budget: p.budget, includeMeals: p.meals, pace: p.pace,
        totalEntranceCost: g.totalEntranceCost, totalTransportCost: g.totalTransportCost, totalMealCost: g.totalMealCost,
        totalEstimatedCost: g.totalEstimatedCost, budgetStatus: g.budgetStatus, generationNotes: g.generationNotes.join("\n") || null,
        createdAt: created,
        stops: {
          create: stops.map((s) => ({
            spotId: s.spot.id, dayNumber: s.dayNumber, order: s.order, estimatedArrivalTime: s.estimatedArrivalTime,
            estimatedDurationMinutes: s.estimatedDurationMinutes, entranceCost: s.entranceCost,
            transportCostFromPrevious: s.transportCostFromPrevious, distanceFromPreviousKm: s.distanceFromPreviousKm,
          })),
        },
      },
    })
    n++
    console.log(`  ${p.name}: ${stops.length} stops, ₱${Math.round(g.totalEstimatedCost).toLocaleString()} of ₱${p.budget.toLocaleString()} (${g.budgetStatus})`)
  }
  console.log(`Added ${n} sample itineraries`)
  await prisma.$disconnect()
  process.exit(0)
}

main().catch((e) => { console.error(e); process.exit(1) })
