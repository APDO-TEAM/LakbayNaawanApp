/**
 * Three "postcard" photos — Beaches, Waterfalls, Mountains — picked from
 * published destinations (Home banner and Itinerary hero, Revision Report v2 §9).
 * Waterfalls go by name ("… Falls", "… Spring"); the others by category.
 */
export function pickPolaroids(spots: { name: string; coverImage: string | null; category: { name: string } | null }[]) {
  return ([["Beaches", /beach/i, null], ["Waterfalls", /nature/i, /falls|spring/i], ["Mountains", /mountain/i, null]] as const).flatMap(([label, cat, name]) => {
    const byName = name ? spots.find((sp) => sp.coverImage && name.test(sp.name)) : undefined
    const spot = byName ?? spots.find((sp) => sp.coverImage && cat.test(sp.category?.name ?? ""))
    return spot ? [{ label, image: spot.coverImage! }] : []
  })
}
