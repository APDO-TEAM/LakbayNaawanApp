import { prisma } from "@/lib/db/prisma"
import { DISPLAYED_THEME_VALUES, THEMES } from "@/lib/constants/itinerary-themes"
import { NAAWAN_BUS_TERMINAL_SLUG } from "@/lib/services/itinerary.service"
import type { ItineraryTheme } from "@prisma/client"

export interface ThemeAssignableSpot {
  id: string
  name: string
  barangay: string | null
  categoryName: string | null
  themes: string[]
}

export interface ThemeOverview {
  value: string
  label: string
  desc: string
  color: string
  destinationCount: number
  destinations: { id: string; name: string; slug: string; status: string }[]
}

// The 4 tourist-facing themes are fixed (tied to the generator's own
// category/activity mappings — see THEME_CATEGORY_SLUGS in
// itinerary.service.ts), so this is a view over the existing tag
// assignments rather than a free-form CRUD catalog.
export async function getThemeOverview(): Promise<ThemeOverview[]> {
  return Promise.all(
    DISPLAYED_THEME_VALUES.map(async (value) => {
      const spots = await prisma.touristSpot.findMany({
        where: { themes: { has: value as ItineraryTheme } },
        select: { id: true, name: true, slug: true, status: true },
        orderBy: { name: "asc" },
      })
      const meta = THEMES.find((t) => t.value === value)!
      return {
        value,
        label: meta.label,
        desc: meta.desc,
        color: meta.color,
        // Only published (active) destinations count; drafts and archived ones aren't used (#213)
        destinationCount: spots.filter((s) => s.status === "PUBLISHED").length,
        destinations: spots,
      }
    })
  )
}

// All real tourist spots (excludes the Naawan Bus Terminal reference
// location), with their current theme tags — used to populate the
// checkbox list in the "Edit Theme" modal.
export async function getSpotsForThemeAssignment(): Promise<ThemeAssignableSpot[]> {
  const spots = await prisma.touristSpot.findMany({
    where: { slug: { not: NAAWAN_BUS_TERMINAL_SLUG } },
    select: { id: true, name: true, barangay: true, themes: true, category: { select: { name: true } } },
    orderBy: { name: "asc" },
  })
  return spots.map((s) => ({
    id: s.id,
    name: s.name,
    barangay: s.barangay,
    categoryName: s.category?.name ?? null,
    themes: s.themes,
  }))
}

// Replaces theme membership for exactly the spots whose checked state
// actually changed — leaves every other theme tag on each spot untouched
// (a spot can belong to multiple themes).
export async function setThemeAssignments(themeValue: ItineraryTheme, selectedSpotIds: string[]) {
  const allSpots = await prisma.touristSpot.findMany({
    where: { slug: { not: NAAWAN_BUS_TERMINAL_SLUG } },
    select: { id: true, themes: true },
  })
  const selectedSet = new Set(selectedSpotIds)
  const updates = allSpots
    .filter((s) => selectedSet.has(s.id) !== s.themes.includes(themeValue))
    .map((s) => {
      const newThemes = selectedSet.has(s.id)
        ? [...s.themes, themeValue]
        : s.themes.filter((t) => t !== themeValue)
      return prisma.touristSpot.update({ where: { id: s.id }, data: { themes: newThemes } })
    })
  if (updates.length > 0) await prisma.$transaction(updates)
}
