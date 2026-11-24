// Filter chips for the public Dining and Accommodation pages (#281): no duplicates, nothing that
// duplicates another filter.

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()

/** Meal types live only in the Meal Type dropdown, never as tags. */
export const MEAL_TYPE_NAMES = ["Breakfast", "Lunch", "Dinner"]

/**
 * Dining tag chips: cuisine and dietary tags only (no Breakfast/Lunch/Dinner), one per name
 * (Cafe/Café count as one; the one used by more places wins). Every active tag stays available.
 */
export function diningTagChips<T extends { id: string; name: string; _count?: { dining: number } }>(tags: T[]): T[] {
  const meals = new Set(MEAL_TYPE_NAMES.map(norm))
  const best = new Map<string, T>()
  for (const t of tags) {
    const key = norm(t.name)
    if (!key || meals.has(key)) continue
    const seen = best.get(key)
    if (!seen || (t._count?.dining ?? 0) > (seen._count?.dining ?? 0)) best.set(key, t)
  }
  return [...best.values()].sort((a, b) => a.name.localeCompare(b.name))
}

/** Accommodation type chips: each type once (ignoring case, spacing and blanks), alphabetical. */
export function accommodationTypeChips(types: (string | null | undefined)[]): string[] {
  const byKey = new Map<string, string>()
  for (const t of types) {
    const name = t?.trim().replace(/\s+/g, " ")
    if (name && !byKey.has(norm(name))) byKey.set(norm(name), name)
  }
  return [...byKey.values()].sort((a, b) => a.localeCompare(b))
}
