// Fares in a Travel Guide (#163/#164). A step linked to a registered Transport Fare Route
// always shows that route's current fare; otherwise its own fare. A missing fare is
// "not available" — never counted as ₱0.

export interface FareSource {
  fare: number | null
  fareRoute?: { fare: number; isActive: boolean } | null
}

/** The fare a tourist pays for this ride, or null when it isn't known. */
export function stepFare(step: FareSource): number | null {
  if (step.fareRoute?.isActive) return step.fareRoute.fare
  return step.fare ?? null
}

/** Total of all rides, or null when any ride's fare is not available. */
export function totalFare(steps: FareSource[]): number | null {
  let sum = 0
  for (const s of steps) {
    const f = stepFare(s)
    if (f == null) return null
    sum += f
  }
  return sum
}

export const FARE_NOT_AVAILABLE = "Fare Not Available"

export function peso(n: number): string {
  return `₱${n.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`
}

export function fareLabel(n: number | null): string {
  return n == null ? FARE_NOT_AVAILABLE : peso(n)
}
