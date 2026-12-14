/**
 * Shown only on the demo / testing deployment (NEXT_PUBLIC_DEMO_MODE=1, #168): the demo database
 * holds sample fares, fees, visitor numbers and reviews that are not verified facts.
 */
export function DemoBanner() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "1") return null
  return (
    <div role="note" aria-label="Demo data" className="bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
      Demo system — some fares, fees, travel times, visitor numbers and reviews are sample data for demonstration only.
    </div>
  )
}
