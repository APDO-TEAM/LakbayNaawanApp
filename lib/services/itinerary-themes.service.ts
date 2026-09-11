import { prisma } from "@/lib/db/prisma"
import { DISPLAYED_THEME_VALUES, THEMES } from "@/lib/constants/itinerary-themes"
import type { ItineraryTheme } from "@prisma/client"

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
        destinationCount: spots.length,
        destinations: spots,
      }
    })
  )
}
