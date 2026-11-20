import { TRAVEL_GUIDE_START } from "@/lib/validations/spot-travel-guide.schema"

/**
 * How a Travel Guide's rows read (#239). A guide made in the editor is a set of rides that follow the
 * same route from Naawan Bus Terminal — e.g. Tricycle or Bajaj, each with its own registered fare —
 * and one list of instructions (stored one per line on each ride). Older guides are ordered rides
 * from one place to the next ("legacy"), and are still shown that way.
 */
export type GuideRow = { transportType: string; instruction: string; boardingLocation: string; dropOffLocation: string; fareRouteId: string | null; fare: number | null }

export function guideShape<T extends GuideRow>(rows: T[]):
  | { kind: "options"; rides: T[]; instructions: string[] }
  | { kind: "legacy"; rides: T[] } {
  const types = new Set(rows.map((r) => r.transportType))
  const same = rows.every((r) => r.boardingLocation === TRAVEL_GUIDE_START && r.instruction === rows[0].instruction && r.dropOffLocation === rows[0].dropOffLocation)
  if (rows.length && same && types.size === rows.length) {
    return { kind: "options", rides: rows, instructions: rows[0].instruction.split("\n").map((l) => l.trim()).filter(Boolean) }
  }
  return { kind: "legacy", rides: rows }
}
