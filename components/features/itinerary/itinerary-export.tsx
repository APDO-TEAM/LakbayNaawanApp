import { forwardRef } from "react"
import type { GeneratedItinerary, GeneratedStop, TimelineEntry, AccommodationRecommendation } from "@/lib/services/itinerary.service"
import { allCheckins, estimateTravelMinutes, formatTime12, stopsOfDay } from "@/lib/services/itinerary-timeline"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { formatDate, formatCurrency } from "@/lib/utils/format"

/**
 * The saved itinerary (Save as PNG / PDF): a dedicated travel-document layout, not a
 * screenshot of the page (#135). Every block carries data-export-block so the PDF can be
 * paged without cutting one; data-export-break starts a new PDF page (each day after Day 1).
 */
export const ItineraryExport = forwardRef<HTMLDivElement, { itinerary: GeneratedItinerary; themeLabel: string; planLabel?: string; grandTotal?: number }>(
  function ItineraryExport({ itinerary: it, themeLabel, planLabel, grandTotal }, ref) {
    // The same Grand Total as the Trip Cost card (other expenses and cottages included) (#162)
    const total = grandTotal ?? it.totalEstimatedCost + it.otherExpenses.total
    const nights = it.includeAccommodation ? Math.max(it.numberOfDays - 1, 0) : 0
    const dayDate = (n: number) => (it.startDate ? formatDate(addDays(it.startDate, n - 1)) : null)
    const travelers = [
      it.adultCount && `${it.adultCount} Adult${it.adultCount !== 1 ? "s" : ""}`,
      it.childCount && `${it.childCount} Child${it.childCount !== 1 ? "ren" : ""}`,
      it.seniorCount && `${it.seniorCount} Senior${it.seniorCount !== 1 ? "s" : ""}`,
    ].filter(Boolean).join(", ")
    const stays = groupStays(allCheckins(it.days)).map((st) => ({
      ...st,
      checkinTime: timeOf(it, st.firstNight, "ACCOMMODATION_CHECKIN"),
      checkoutTime: timeOf(it, st.lastNight + 1, "ACCOMMODATION_CHECKOUT"),
    }))
    const lines = [
      { label: "Entrance Fees", value: it.totalEntranceCost },
      { label: "Transportation", value: it.totalTransportCost },
      { label: "Accommodation", value: it.totalAccommodationCost },
      { label: "Activities", value: it.totalActivityCost },
    ]
    // Flat "other expenses" and cottages have no column of their own — the remainder (same as the Trip Cost card)
    const other = Math.max(0, Math.round((total - lines.reduce((s, l) => s + l.value, 0)) * 100) / 100)
    const notes = [
      it.hasOwnVehicle
        ? "You're using your own vehicle, so transportation fares are not included."
        : "Fares come from the Tourism Office's registered Transportation Fare Routes. Legs marked “Fare Not Registered” are not in the total — ask the driver before the ride.",
      it.totalMealCost > 0
        ? `Suggested meals (about ${formatCurrency(it.totalMealCost)} for the group) are optional and not included in the total.`
        : "Accommodation costs are estimates; actual spending may vary.",
      "Times are estimates. Check each destination's opening hours before you go.",
      ...it.generationNotes.filter((n) => !/No registered transportation fare|Starting leg transport/.test(n)).slice(0, 3),
    ]

    return (
      <div ref={ref} aria-label="Itinerary export" className="w-[794px] bg-white px-10 py-9 font-sans text-stone-900">
        <header data-export-block className="flex items-end justify-between border-b-2 border-emerald-700 pb-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">LakbayNaawan · Travel Itinerary</p>
            <h1 className="mt-1 text-[28px] font-bold leading-tight">Your Naawan Trip</h1>
          </div>
          <p className="text-right text-xs text-stone-500">Naawan, Misamis Oriental</p>
        </header>

        <section data-export-block aria-label="Trip Overview" className="pt-5">
          <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-800">Trip Overview</h2>
          <dl className="mt-2 grid grid-cols-3 gap-x-6 gap-y-3 rounded-xl border border-stone-200 bg-stone-50 px-5 py-4 text-sm">
            {[
              ["Trip Dates", it.startDate ? (it.numberOfDays > 1 ? `${dayDate(1)} – ${dayDate(it.numberOfDays)}` : dayDate(1)) : "—"],
              ["Duration", `${it.numberOfDays} Day${it.numberOfDays !== 1 ? "s" : ""}${nights ? ` / ${nights} Night${nights !== 1 ? "s" : ""}` : ""}`],
              ["Travelers", `${it.groupSize}${travelers ? ` (${travelers})` : ""}`],
              [planLabel ? "Plan" : "Theme", planLabel ?? themeLabel],
              ["Starting Point", it.startingLocation],
              ["Budget", formatCurrency(it.budget)],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11px] font-medium uppercase tracking-wide text-stone-500">{k}</dt>
                <dd className="font-semibold leading-snug">{v}</dd>
              </div>
            ))}
          </dl>
        </section>

        {it.days.map((day) => (
          <ExportDay key={day.dayNumber} day={day} it={it} date={dayDate(day.dayNumber)} />
        ))}

        {stays.length > 0 && (
          <section data-export-block aria-label="Accommodation" className="pt-6">
            <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-800">Accommodation</h2>
            <div className="mt-2 space-y-2">
              {stays.map((s) => (
                <div key={`${s.acc.id}-${s.firstNight}`} className="grid grid-cols-[1fr_auto] gap-x-4 rounded-xl border border-stone-200 px-5 py-3 text-sm">
                  <div>
                    <p className="font-bold">{s.acc.name}{s.acc.roomTypeName ? <span className="font-normal text-stone-500"> · {s.acc.roomTypeName}</span> : null}</p>
                    <p className="text-stone-600">{s.acc.address}</p>
                    <p className="mt-1 text-stone-600">
                      Check-in: Day {s.firstNight}{dayDate(s.firstNight) ? ` (${dayDate(s.firstNight)})` : ""}{s.checkinTime ? `, ${s.checkinTime}` : ""}
                      {" · "}Check-out: Day {s.lastNight + 1}{dayDate(s.lastNight + 1) ? ` (${dayDate(s.lastNight + 1)})` : ""}{s.checkoutTime ? `, ${s.checkoutTime}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-stone-500">{s.nights} night{s.nights !== 1 ? "s" : ""}</p>
                    <p className="font-bold">{formatCurrency(s.cost)}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        <section data-export-block aria-label="Total Estimated Trip Cost" className="pt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-800">Total Estimated Trip Cost</h2>
          <dl className="mt-2 rounded-xl border border-stone-200 px-5 py-3 text-sm">
            {[...lines, { label: "Other Estimated Expenses", value: other }].filter((l) => l.value > 0 || l.label === "Entrance Fees" || l.label === "Transportation").map((l) => (
              <div key={l.label} className="flex justify-between py-1">
                <dt className="text-stone-600">{l.label}</dt>
                <dd className="font-medium tabular-nums">{formatCurrency(l.value)}</dd>
              </div>
            ))}
            <div className="mt-1 flex justify-between border-t border-stone-200 pt-2 text-base">
              <dt className="font-bold">Grand Total</dt>
              <dd className="font-bold tabular-nums text-emerald-800">{formatCurrency(total)}</dd>
            </div>
          </dl>
        </section>

        <section data-export-block aria-label="Important Notes" className="pt-6">
          <h2 className="text-sm font-bold uppercase tracking-wide text-emerald-800">Important Notes</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-stone-600">
            {notes.map((n) => <li key={n}>{n}</li>)}
          </ul>
          <p className="mt-5 text-center text-[11px] text-stone-400">Generated with LakbayNaawan · Municipal Tourism Office of Naawan</p>
        </section>
      </div>
    )
  }
)

function ExportDay({ day, it, date }: { day: GeneratedItinerary["days"][number]; it: GeneratedItinerary; date: string | null }) {
  const stops = stopsOfDay(day)
  const meals = day.timeline.filter((e): e is Extract<TimelineEntry, { type: "MEAL" }> => e.type === "MEAL")
  const distance = stops.reduce((s, st) => s + (st.distanceFromPreviousKm ?? 0), 0)
  const travel = stops.reduce((s, st) => s + estimateTravelMinutes(st.distanceFromPreviousKm), 0)
  const entrance = stops.reduce((s, st) => s + st.entranceCost, 0)
  const daily = entrance
    + stops.reduce((s, st) => s + st.transportCostFromPrevious + st.activityCost, 0) // suggested meals aren't in the cost (#162)

  return (
    <>
      <div data-export-block data-export-break={day.dayNumber > 1 ? "" : undefined} className="flex items-baseline justify-between pt-7 pb-2">
        <h2 className="text-xl font-bold">Day {day.dayNumber}</h2>
        {date && <p className="text-sm font-medium text-stone-500">{date}</p>}
      </div>
      {day.dayNumber === 1 && stops.length > 0 && (
        <div data-export-block className="flex items-center gap-3 text-sm">
          <Dot hollow />
          <p className="font-semibold">{it.startingLocation} <span className="font-normal text-stone-500">· Starting point</span></p>
        </div>
      )}
      {day.timeline.map((e) => {
        if (e.type === "STOP") return <ExportStop key={`s-${e.stop.spot.id}`} stop={e.stop} it={it} />
        const label = e.type === "MEAL"
          ? `${e.meal} · ${e.dining.name}`
          : `${e.type === "ACCOMMODATION_CHECKIN" ? "Check-in" : "Check-out"} · ${e.accommodation.name}`
        const cost = e.type === "MEAL" ? e.dining.estimatedCostPerPerson * it.groupSize : null
        return (
          <div key={`${e.type}-${e.order}`} data-export-block className="flex items-center gap-3 py-1.5 pl-0 text-sm">
            <Dot small />
            <p className="w-[72px] shrink-0 font-semibold text-stone-500">{e.estimatedTime}</p>
            <p className="flex-1 text-stone-700">{label}</p>
            {cost != null && <p className="text-stone-500 tabular-nums">~{formatCurrency(cost)}</p>}
          </div>
        )
      })}
      <dl data-export-block aria-label={`Day ${day.dayNumber} Summary`} className="mt-3 grid grid-cols-5 rounded-xl bg-emerald-50 px-4 py-3 text-center text-sm">
        {[
          ["Places", String(stops.length)],
          ["Distance", `${distance.toFixed(1)} km`],
          ["Travel Time", `~${travel} min`],
          ["Entrance Fees", formatCurrency(entrance)],
          ["Est. Daily Cost", formatCurrency(daily)],
        ].map(([k, v]) => (
          <div key={k}>
            <dd className="font-bold text-emerald-900">{v}</dd>
            <dt className="text-[11px] text-emerald-800/80">{k}</dt>
          </div>
        ))}
      </dl>
    </>
  )
}

function ExportStop({ stop, it }: { stop: GeneratedStop; it: GeneratedItinerary }) {
  const location = stop.spot.barangay ? `Brgy. ${stop.spot.barangay}, Naawan` : stop.spot.address
  const activities = stop.availableActivities.filter((a) => stop.selectedActivityIds.includes(a.id)).map((a) => a.name)
  const ride = it.hasOwnVehicle ? "Own vehicle" : stop.transportTypeFromPrevious ? TRANSPORT_TYPE_LABELS[stop.transportTypeFromPrevious] : "Local transport"
  // No registered fare → none is shown or estimated (#134)
  const fare = it.hasOwnVehicle ? null : (stop.fareRegistered ?? stop.transportCostFromPrevious > 0) ? formatCurrency(stop.transportCostFromPrevious) : "Fare Not Registered"
  return (
    <>
      {/* The leg into this stop, between destinations */}
      <div data-export-block className="flex items-center gap-3 py-1 text-xs text-stone-600">
        <span className="flex w-3 justify-center text-stone-400">↓</span>
        <p>
          <span className="font-semibold text-stone-800">{ride}</span>
          {stop.distanceFromPreviousKm != null && ` • ${stop.distanceFromPreviousKm.toFixed(1)} km`}
          {` • ~${estimateTravelMinutes(stop.distanceFromPreviousKm)} min`}
          {fare && <> • <span className={fare === "Fare Not Registered" ? "font-semibold text-amber-700" : "font-semibold text-stone-800"}>{fare}</span></>}
        </p>
      </div>
      <div data-export-block className="flex gap-3 rounded-xl border border-stone-200 px-4 py-3 text-sm">
        <Dot />
        <p className="w-[72px] shrink-0 pt-px font-bold text-emerald-800">{stop.estimatedArrivalTime}</p>
        <div className="min-w-0 flex-1">
          <p className="font-bold">{stop.spot.name}</p>
          <p className="text-stone-600">{location}</p>
          <p className="mt-1 text-stone-600">
            {formatDuration(stop.estimatedDurationMinutes)} visit · Entrance {stop.entranceCost > 0 ? formatCurrency(stop.entranceCost) : "Free"}
            {stop.activityCost > 0 && ` · Activities ${formatCurrency(stop.activityCost)}`}
          </p>
          {activities.length > 0 && <p className="text-stone-600">Activities: {activities.join(", ")}</p>}
          {stop.spot.openingTime && stop.spot.closingTime && (
            <p className="text-xs text-stone-500">Open {clock(stop.spot.openingTime)} – {clock(stop.spot.closingTime)}</p>
          )}
        </div>
      </div>
    </>
  )
}

function Dot({ hollow, small }: { hollow?: boolean; small?: boolean }) {
  return <span aria-hidden className={`mt-1 block shrink-0 rounded-full ${small ? "h-2 w-2 bg-stone-300" : hollow ? "h-3 w-3 border-2 border-emerald-700" : "h-3 w-3 bg-emerald-700"}`} />
}

function timeOf(it: GeneratedItinerary, dayNumber: number, type: "ACCOMMODATION_CHECKIN" | "ACCOMMODATION_CHECKOUT") {
  const e = it.days.find((d) => d.dayNumber === dayNumber)?.timeline.find((x) => x.type === type)
  return e && "estimatedTime" in e ? e.estimatedTime : undefined
}

// Opening hours are stored either as "07:00" or already as "7:00 AM"
const clock = (t: string) => (/[ap]m/i.test(t) ? t : formatTime12(t))

function addDays(isoDate: string, n: number) {
  const d = new Date(`${isoDate}T00:00:00`)
  d.setDate(d.getDate() + n)
  return d
}

function formatDuration(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return m ? `${h} hr ${m} min` : `${h} hr${h !== 1 ? "s" : ""}`
}

/** Consecutive nights at the same place become one stay. */
function groupStays(checkins: { afterDayNumber: number; accommodation: AccommodationRecommendation }[]) {
  const stays: { acc: AccommodationRecommendation; firstNight: number; lastNight: number; nights: number; cost: number }[] = []
  for (const c of checkins) {
    const last = stays[stays.length - 1]
    if (last && last.acc.id === c.accommodation.id && last.lastNight === c.afterDayNumber - 1) {
      last.lastNight = c.afterDayNumber; last.nights++; last.cost += c.accommodation.totalCost
    } else stays.push({ acc: c.accommodation, firstNight: c.afterDayNumber, lastNight: c.afterDayNumber, nights: 1, cost: c.accommodation.totalCost })
  }
  return stays
}
