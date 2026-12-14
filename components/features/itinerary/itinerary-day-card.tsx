"use client"

import { EXPAND_BUTTON, HowToGetThere } from "./how-to-get-there"
import { PhotoLightbox } from "@/components/shared/image-carousel"
import { useState, type ReactNode } from "react"
import Link from "next/link"
import Image from "@/components/shared/safe-image"
import type { LucideIcon } from "lucide-react"
import {
  MapPin, Clock, Navigation, Car, ChevronDown, ChevronRight, Home, Plus, X,
  Trash2, UtensilsCrossed, Ticket, LogOut,  MoreVertical, Hotel, BedDouble, Bus, Store, Image as ImageIcon,
} from "lucide-react"
import { ItineraryStopCard, formatDurationHrs } from "./itinerary-stop-card"
import type {
  AccommodationRecommendation,
  ActivityRecommendation,
  CottageOption,
  DiningRecommendation,
  GeneratedDay,
  GeneratedStop,
  MealType,
  OriginTravelGuide,
  TimelineEntry,
} from "@/lib/services/itinerary.service"
import { ACTIVITY_DURATION_MINUTES, estimateTravelMinutes, stopsOfDay } from "@/lib/services/itinerary-timeline"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { formatCurrency } from "@/lib/utils/format"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"

// Plans saved before #134 have no fareRegistered; for them any fare > 0 came from a route
const isRegisteredFare = (stop: GeneratedStop) => stop.fareRegistered ?? stop.transportCostFromPrevious > 0
const legRide = (stop: GeneratedStop, ownVehicle?: boolean) =>
  ownVehicle ? "Own vehicle" : stop.transportTypeFromPrevious ? TRANSPORT_TYPE_LABELS[stop.transportTypeFromPrevious] : "Local transport"
import { cn } from "@/lib/utils"

export interface CottageState {
  includeCottage: boolean
  selectedCottages: Record<string, CottageOption>
  onAddCottage: (spotId: string) => void
  onRemoveCottage: (spotId: string) => void
  /** Finalized itineraries show the chosen cottage without add/change/remove controls. */
  readOnly?: boolean
}

// Present only while the itinerary is a DRAFT — when it's absent, the day
// renders read-only (no reorder/remove/add, no checkboxes, no "Change").
export interface EditState {
  onRemoveStop: (spotId: string) => void
  onMoveStop: (spotId: string, direction: -1 | 1) => void
  /** Moves a stop to the end of another day (Customize My Trip, #162) */
  onMoveToDay: (spotId: string, dayNumber: number) => void
  numberOfDays: number
  onChangeDestinationClick: (stop: GeneratedStop) => void
  /** "HH:MM" (24h) sets the arrival time; null goes back to the estimate. */
  onChangeTime: (spotId: string, arrivalTime: string | null) => void
  onAddStopClick: (dayNumber: number) => void
  onToggleActivity: (spotId: string, activityId: string, checked: boolean) => void
  onChangeMeal: (dayNumber: number, meal: MealType, diningId: string) => void
  onChangeAccommodation: (afterDayNumber: number, accommodationId: string) => void
  diningOptions: Record<MealType, DiningRecommendation[]>
  accommodationOptions: AccommodationRecommendation[]
  isRecalculating: boolean
}

// ─── Helpers ─────────────────────────────────────────────────────────────────


function addMinutesToTime12(time12: string, minutes: number): string {
  const m = time12.match(/(\d+):(\d+)\s*(AM|PM)/i)
  if (!m) return time12
  const h = parseInt(m[1])
  const min = parseInt(m[2])
  const period = m[3].toUpperCase()
  let t24 = h
  if (period === "PM" && h !== 12) t24 = h + 12
  if (period === "AM" && h === 12) t24 = 0
  const totalMins = t24 * 60 + min + minutes
  const nh = Math.floor(totalMins / 60) % 24
  const nm = totalMins % 60
  const suffix = nh >= 12 ? "PM" : "AM"
  const h12 = nh % 12 || 12
  return `${h12}:${String(nm).padStart(2, "0")} ${suffix}`
}

/** The trip's selected theme — every day carries it (no per-day category label, Revision Report v2 §2). */
export interface DayTheme {
  label: string
  icon: LucideIcon
  desc?: string
}

function to24h(time12: string): string {
  const m = time12.match(/(\d+):(\d+)\s*(AM|PM)/i)
  if (!m) return "08:00"
  let h = parseInt(m[1]) % 12
  if (m[3].toUpperCase() === "PM") h += 12
  return `${String(h).padStart(2, "0")}:${m[2]}`
}

function getDayDate(date: string | null, dayNumber: number): string {
  if (!date) return `Day ${dayNumber}`
  try {
    const d = new Date(date)
    d.setDate(d.getDate() + dayNumber - 1)
    return d.toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric" })
  } catch {
    return `Day ${dayNumber}`
  }
}

function entryTime(entry: TimelineEntry): string {
  return entry.type === "STOP" ? entry.stop.estimatedArrivalTime : entry.estimatedTime
}

/** Everything that day costs: entrance, fares, chosen activities, meals, and that night's stay. */
export function dayCost(day: GeneratedDay, groupSize: number): number {
  return day.timeline.reduce((sum, e) => {
    if (e.type === "STOP") return sum + e.stop.entranceCost + e.stop.transportCostFromPrevious + e.stop.activityCost
    // Suggested meals aren't part of the trip cost (#162)
    if (e.type === "ACCOMMODATION_CHECKIN") return sum + e.accommodation.totalCost
    return sum
  }, 0)
}

function dayStats(day: GeneratedDay) {
  const stops = stopsOfDay(day)
  return {
    stops,
    totalDist: stops.reduce((s, st) => s + (st.distanceFromPreviousKm ?? 0), 0),
    totalTravel: stops.reduce((s, st) => s + estimateTravelMinutes(st.distanceFromPreviousKm), 0),
    totalEntrance: stops.reduce((s, st) => s + st.entranceCost, 0),
    totalActivities: stops.reduce((s, st) => s + st.activityCost, 0),
  }
}

const MEAL_STYLES: Record<MealType, { circle: string; badge: string; card: string }> = {
  // #376: one neutral style for every meal
  Breakfast: { circle: "bg-white border-[#115C35] text-[#115C35]", badge: "bg-[#E8F5EE] text-[#115C35]", card: "border-stone-200 bg-white" },
  Lunch: { circle: "bg-white border-[#115C35] text-[#115C35]", badge: "bg-[#E8F5EE] text-[#115C35]", card: "border-stone-200 bg-white" },
  Dinner: { circle: "bg-white border-[#115C35] text-[#115C35]", badge: "bg-[#E8F5EE] text-[#115C35]", card: "border-stone-200 bg-white" },
}

// ─── DayTabs ──────────────────────────────────────────────────────────────────

interface DayTabsProps {
  totalDays: number
  date: string | null
  selectedDay: number
  onSelect: (day: number) => void
}

export function DayTabs({ totalDays, date, selectedDay, onSelect }: DayTabsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
      {Array.from({ length: totalDays }, (_, i) => i + 1).map((day) => {
        const dateLabel = date ? getDayDate(date, day) : ""
        const active = day === selectedDay
        return (
          <button
            key={day}
            type="button"
            onClick={() => onSelect(day)}
            className={cn(
              "flex flex-col items-start gap-0 rounded-xl px-4 py-2.5 whitespace-nowrap transition-all shrink-0",
              active
                ? "bg-[#115C35] text-white shadow-sm"
                : "border border-stone-200 bg-white text-[#202520] hover:border-[#115C35]/40 hover:text-[#115C35]"
            )}
          >
            <span className={cn("text-xs font-bold", active ? "text-white" : "text-stone-800")}>
              Day {day}
            </span>
            {dateLabel && (
              <span className={cn("text-[10px] leading-tight", active ? "text-emerald-100" : "text-stone-400")}>
                {dateLabel}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}

// ─── Collapsed Day Row ────────────────────────────────────────────────────────

interface CollapsedDayRowProps {
  day: GeneratedDay
  groupSize: number
  date: string | null
  theme?: DayTheme
  onClick: () => void
}

function CollapsedDayRow({ day, groupSize, date, theme, onClick }: CollapsedDayRowProps) {
  const { stops, totalDist, totalTravel } = dayStats(day)
  const dateStr = getDayDate(date, day.dayNumber)
  const total = dayCost(day, groupSize)

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center justify-between rounded-2xl border border-stone-200 bg-white px-5 py-4 hover:border-emerald-300 hover:bg-emerald-50/50 transition-all text-left group"
    >
      <div className="flex items-center gap-3">
        <span className="rounded-xl bg-stone-100 px-3 py-1.5 text-sm font-bold text-stone-700 shrink-0 group-hover:bg-emerald-100 group-hover:text-emerald-800 transition-colors">
          Day {day.dayNumber}
        </span>
        <div>
          {theme && <p className="font-semibold text-stone-900 text-sm">{theme.label}</p>}
          <p className="text-xs text-stone-400">{dateStr}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs text-stone-500">
        <span className="flex items-center gap-1">
          <MapPin className="h-3 w-3" />
          {stops.length} Place{stops.length !== 1 ? "s" : ""}
        </span>
        <span className="flex items-center gap-1">
          <Navigation className="h-3 w-3" />
          {totalDist.toFixed(1)} km
        </span>
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          ~{totalTravel} min
        </span>
        <span className="font-bold text-stone-700">{formatCurrency(total)}</span>
        <ChevronDown className="h-4 w-4 text-stone-400 group-hover:text-emerald-600 transition-colors" />
      </div>
    </button>
  )
}

// ─── Timeline row shell ───────────────────────────────────────────────────────

function TimelineRow({
  time,
  subLabel,
  timeControl,
  marker,
  isLast,
  children,
}: {
  time: ReactNode
  subLabel?: ReactNode
  /** Draft-only "Edit Time" control shown under the time. */
  timeControl?: ReactNode
  marker: ReactNode
  isLast: boolean
  children: ReactNode
}) {
  return (
    <div className="flex gap-3">
      <div className="w-[5.5rem] shrink-0 text-right pt-1">
        <p className="text-xs font-bold text-stone-700">{time}</p>
        {subLabel && <div className="text-[10px] text-stone-400 leading-tight mt-0.5">{subLabel}</div>}
        {timeControl && <div className="mt-1.5 flex justify-end">{timeControl}</div>}
      </div>
      <div className="flex flex-col items-center shrink-0 w-9">
        {marker}
        {!isLast && <div className="w-0.5 bg-stone-200 flex-1 mt-1 min-h-[24px]" />}
      </div>
      <div className="flex-1 min-w-0 pb-4">{children}</div>
    </div>
  )
}

// ─── Edit controls (draft only) ───────────────────────────────────────────────

const CHANGE_BUTTON =
  "print-hidden inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 shadow-sm hover:border-emerald-400 hover:text-emerald-700 disabled:opacity-40 disabled:pointer-events-none transition-colors shrink-0"

function EditTimeButton({ stop, disabled, onSave }: { stop: GeneratedStop; disabled: boolean; onSave: (time: string | null) => void }) {
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(() => to24h(stop.estimatedArrivalTime))
  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (o) setValue(to24h(stop.estimatedArrivalTime)) }}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          aria-label={`Edit time for ${stop.spot.name}`}
          className="print-hidden inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 disabled:opacity-40 disabled:pointer-events-none"
        >
          <Clock className="h-3 w-3" />
          Edit Time
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-64 space-y-3">
        <div>
          <label htmlFor={`time-${stop.spot.id}`} className="text-xs font-semibold text-stone-700">Arrival time at {stop.spot.name}</label>
          <input
            id={`time-${stop.spot.id}`}
            type="time"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-stone-500">Everything after this stop moves with it.</p>
        </div>
        <div className="flex gap-2">
          {stop.fixedArrivalTime && (
            <button type="button" onClick={() => { setOpen(false); onSave(null) }} className="flex-1 rounded-lg border border-stone-200 px-2 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50">
              Use suggested
            </button>
          )}
          <button
            type="button"
            disabled={!/^\d{2}:\d{2}$/.test(value)}
            onClick={() => { setOpen(false); onSave(value) }}
            className="flex-1 rounded-lg bg-emerald-600 px-2 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
          >
            Save Time
          </button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

// ─── "Change" picker shared by meal and stay rows ─────────────────────────────

function ChangePicker<T>({
  label,
  buttonLabel,
  icon: Icon,
  options,
  currentKey,
  getKey,
  renderOption,
  onPick,
  disabled,
}: {
  label: string
  buttonLabel: string
  icon: LucideIcon
  options: T[]
  currentKey: string | null
  getKey: (o: T) => string | null
  renderOption: (o: T) => ReactNode
  onPick: (key: string) => void
  disabled: boolean
}) {
  const alternatives = options.filter((o) => {
    const key = getKey(o)
    return key != null && key !== currentKey
  })
  if (alternatives.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={CHANGE_BUTTON}
        >
          <Icon className="h-3.5 w-3.5" />
          {buttonLabel}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-72 overflow-y-auto w-72">
        <DropdownMenuLabel className="text-xs">{label}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {alternatives.map((o) => (
          <DropdownMenuItem key={getKey(o)!} onClick={() => onPick(getKey(o)!)} className="flex flex-col items-start gap-0.5">
            {renderOption(o)}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** #376: outlined buttons — dark green text, a subtle green border, light green on hover */
const OUTLINE_BTN = "inline-flex items-center gap-1.5 rounded-lg border border-[#115C35]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#115C35] transition-colors hover:bg-[#E8F5EE]"

/** View menu photo (#376): every menu photo in the system carousel (#313) */
function MenuPhotos({ name, urls }: { name: string; urls: string[] }) {
  const [open, setOpen] = useState<number | null>(null)
  return (
    <>
      <button type="button" onClick={() => setOpen(0)} className={OUTLINE_BTN}><ImageIcon className="h-3.5 w-3.5" />View menu photo{urls.length > 1 ? `s (${urls.length})` : ""}</button>
      {open !== null && <PhotoLightbox images={urls.map((url, i) => ({ id: `${i}-${url}`, url, alt: `${name} menu ${i + 1}` }))} index={open} alt={`${name} menu`} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}

// ─── Activities sub-section (inside a stop) ───────────────────────────────────

function StopActivities({ stop, groupSize, editState }: { stop: GeneratedStop; groupSize: number; editState?: EditState }) {
  const selected = new Set(stop.selectedActivityIds)

  if (!editState) {
    const chosen = stop.availableActivities.filter((a) => selected.has(a.id))
    if (chosen.length === 0) return null
    return (
      <details className="group/act">
        <summary className={EXPAND_BUTTON}>
          <span className="flex items-center gap-2"><Ticket className="h-4 w-4" />Activities ({chosen.length})</span>
          <ChevronDown aria-hidden className="h-5 w-5 transition-transform group-open/act:rotate-180" />
        </summary>
        <ul className="mt-2 space-y-1 px-2">
          {chosen.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-2 text-xs text-stone-700">
              <span className="truncate">{a.name}</span>
              <span className="shrink-0 font-semibold text-rose-700">
                {a.price ? formatCurrency(a.price * groupSize) : "Free"}
              </span>
            </li>
          ))}
        </ul>
      </details>
    )
  }

  if (stop.availableActivities.length === 0) return null

  // Collapsed by default so the timeline stays compact (Revision Report v4 §4)
  return (
    <details className="group/act">
      <summary className={EXPAND_BUTTON}>
        <span className="flex items-center gap-2"><Ticket className="h-4 w-4" />Activities ({stop.availableActivities.length}){selected.size > 0 && <span className="font-normal opacity-80"> · {selected.size} selected</span>}</span>
        <span className="flex items-center gap-2">
          {stop.activityCost > 0 && <span className="font-bold text-[#202520]">{formatCurrency(stop.activityCost)}</span>}
          <ChevronDown aria-hidden className="h-5 w-5 transition-transform group-open/act:rotate-180" />
        </span>
      </summary>
      <ul className="mt-2 space-y-1.5">
        {stop.availableActivities.map((a: ActivityRecommendation) => {
          const id = `act-${stop.spot.id}-${a.id}`
          const checked = selected.has(a.id)
          return (
            <li key={a.id} className="flex items-start gap-2.5">
              <input
                id={id}
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-stone-300 accent-rose-600 cursor-pointer disabled:cursor-not-allowed"
                checked={checked}
                disabled={editState.isRecalculating}
                onChange={(e) => editState.onToggleActivity(stop.spot.id, a.id, e.target.checked)}
              />
              <label htmlFor={id} className="flex-1 min-w-0 cursor-pointer">
                <span className="flex items-center justify-between gap-2">
                  <span className={cn("text-xs font-semibold truncate", checked ? "text-stone-900" : "text-stone-700")}>{a.name}</span>
                  <span className="text-[11px] font-semibold text-rose-700 shrink-0">
                    {a.price ? `${formatCurrency(a.price)}/person` : "Free"}
                  </span>
                </span>
                <span className="block text-[10px] text-stone-500">
                  +{ACTIVITY_DURATION_MINUTES} min{a.scheduleInfo ? ` · ${a.scheduleInfo}` : ""}
                  {a.slug && (
                    <>
                      {" · "}
                      <Link href={`/activities/${a.slug}`} className="text-emerald-700 hover:underline" target="_blank">
                        Details
                      </Link>
                    </>
                  )}
                </span>
              </label>
            </li>
          )
        })}
      </ul>
    </details>
  )
}

// ─── Cottage sub-section (inside a stop) ──────────────────────────────────────

function StopCottage({ stop, cottageState }: { stop: GeneratedStop; cottageState: CottageState }) {
  const selected = cottageState.selectedCottages[stop.spot.id]
  if (cottageState.readOnly) {
    if (!selected) return null
    return (
      <div className="bg-amber-50/70 px-4 py-2.5 flex items-start gap-2">
        <Home className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
        <div>
          <p className="text-xs font-bold text-amber-800">Cottage Rental — {selected.label}</p>
          <p className="text-xs font-bold text-amber-700 mt-0.5">{formatCurrency(selected.ratePerDay)}/day</p>
        </div>
      </div>
    )
  }
  if (stop.availableCottages.length === 0) return null
  return selected ? (
    <div className="bg-amber-50/70 px-4 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2">
          <Home className="h-4 w-4 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-bold text-amber-800">Cottage Rental</p>
              <span className="text-[10px] bg-amber-200 text-amber-800 rounded-full px-1.5 py-0.5 font-semibold">Selected</span>
            </div>
            <p className="text-xs font-semibold text-amber-900 mt-0.5">{selected.label}</p>
            {selected.description && (
              <p className="text-[11px] text-amber-600">Capacity: {selected.description}</p>
            )}
            <p className="text-xs font-bold text-amber-700 mt-0.5">{formatCurrency(selected.ratePerDay)}/day</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => cottageState.onAddCottage(stop.spot.id)}
            className="text-[11px] text-amber-700 font-semibold hover:text-amber-900 underline-offset-2 hover:underline"
          >
            Change
          </button>
          <button
            type="button"
            onClick={() => cottageState.onRemoveCottage(stop.spot.id)}
            className="flex items-center justify-center h-5 w-5 rounded-full bg-amber-200 text-amber-700 hover:bg-amber-300 transition-colors"
            aria-label="Remove cottage"
          >
            <X className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  ) : (
    <div className="px-4 py-2.5 flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <Home className="h-4 w-4 text-stone-500" />
        <div>
          <p className="text-sm font-semibold text-stone-800">Cottage Rental</p>
          <p className="text-[11px] text-stone-400">Not Included — Add a cottage to include in trip cost</p>
        </div>
      </div>
      <button
        type="button"
        onClick={() => cottageState.onAddCottage(stop.spot.id)}
        className="flex items-center gap-1 rounded-lg bg-amber-100 border border-amber-200 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-200 transition-colors shrink-0"
      >
        <Plus className="h-3 w-3" />
        Add Cottage Rental
      </button>
    </div>
  )
}


// ─── Expanded Day ─────────────────────────────────────────────────────────────

interface ExpandedDayProps {
  /** Day summaries only for multi-day trips (#214) */
  multiDay?: boolean
  day: GeneratedDay
  groupSize: number
  date: string | null
  startingLocation?: string
  originTravelGuide?: OriginTravelGuide | null
  theme?: DayTheme
  onCollapse: () => void
  cottageState?: CottageState
  editState?: EditState
  hasOwnVehicle?: boolean
}

function ExpandedDay({ multiDay = false, day, groupSize, date, startingLocation, originTravelGuide, theme, onCollapse, cottageState, editState, hasOwnVehicle }: ExpandedDayProps) {
  const { dayNumber, timeline } = day
  const { stops, totalDist, totalTravel, totalEntrance, totalActivities } = dayStats(day)
  const dateStr = getDayDate(date, dayNumber)
  const total = dayCost(day, groupSize)
  const disabled = editState?.isRecalculating ?? false

  return (
    <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
      {/* Day header — click to collapse; kept in PDF/PNG exports (v4 §5); #376: light green */}
      <button
        type="button"
        data-export-keep
        onClick={onCollapse}
        className="w-full flex items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#cfe9da] bg-[#E8F5EE] hover:bg-[#ddf0e5] transition-colors text-left flex-wrap"
      >
        <div className="flex items-center gap-3 flex-wrap">
          <span className="rounded-xl bg-[#115C35] px-4 py-2 text-base font-bold text-white shrink-0">Day {dayNumber}</span>
          {date && (
            <span className="rounded-lg bg-white border border-emerald-100 px-2.5 py-1.5 text-xs font-medium text-stone-700">{dateStr}</span>
          )}
          {theme && (
            // "Nature & Waterfalls Exploration" (#214)
            <span className="text-base font-bold text-stone-900">{/Spots$|Trip$/.test(theme.label) ? theme.label : `${theme.label} Exploration`}</span>
          )}
        </div>
        <div className="flex items-center gap-4 text-xs text-stone-500 flex-wrap justify-end">
          <span>{stops.length} Place{stops.length !== 1 ? "s" : ""}</span>
          <span>{totalDist.toFixed(1)} km</span>
          <span>~{totalTravel} min</span>
          <span className="text-sm font-bold text-[#115C35]">{formatCurrency(total)}</span>
          <ChevronDown className="h-4 w-4 text-stone-400 rotate-180" />
        </div>
      </button>

      {/* Timeline body */}
      <div className="p-5">
        {/* Journey into Naawan (Day 1 only, when a Major City guide was picked) */}

        {/* Starting point (Day 1) */}
        {startingLocation && (
          <TimelineRow
            time={timeline[0] ? entryTime(timeline[0]) : "8:00 AM"}
            subLabel="Start"
            isLast={timeline.length === 0}
            marker={
              <div className="z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#115C35] text-white shadow-md ring-4 ring-[#E8F5EE]">
                <Bus className="h-4 w-4" />
              </div>
            }
          >
            <div className="rounded-2xl border border-stone-200 bg-white px-4 py-3 shadow-sm">
              <p className="text-sm font-bold text-stone-900">{startingLocation}</p>
              <p className="text-xs text-stone-500">Your adventure begins here!</p>
            </div>
          </TimelineRow>
        )}

        {timeline.length === 0 && (
          <p className="text-xs text-stone-400 text-center py-4">No destinations planned for this day yet.</p>
        )}

        {timeline.map((entry, idx) => {
          const isLast = idx === timeline.length - 1

          if (entry.type === "STOP") {
            const stop = entry.stop
            const departureTime = addMinutesToTime12(stop.estimatedArrivalTime, stop.estimatedDurationMinutes)
            return (
              <TimelineRow key={`stop-${stop.spot.id}`}
                time={<>{stop.estimatedArrivalTime} –<br />{departureTime}</>}
                subLabel={`(${formatDurationHrs(stop.estimatedDurationMinutes)})`}
                isLast={isLast}
                marker={<div className="z-10 flex h-9 w-9 items-center justify-center rounded-full bg-[#115C35] text-sm font-bold text-white shadow-md ring-4 ring-[#E8F5EE]">{stop.order}</div>}
              >
                {/* One card per destination: details, then How to Get There, Activities and Cottage Rental inside it (#214) */}
                <article aria-label={stop.spot.name} className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
                  <div className="flex gap-3 p-3">
                    <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-emerald-50 sm:h-24 sm:w-36">
                      {stop.spot.coverImage && <Image src={stop.spot.coverImage} alt={stop.spot.name} fill sizes="144px" className="object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      {/* #376: one consistent category label */}
                      {stop.spot.category && <span className="inline-block rounded-full bg-[#E8F5EE] px-2 py-0.5 text-[10px] font-bold text-[#115C35]">{stop.spot.category.name}</span>}
                      <h4 className="mt-0.5 text-base font-bold leading-tight text-stone-900">
                        <Link href={`/destinations/${stop.spot.slug}`} target="_blank" className="hover:underline">{stop.spot.name}</Link>
                      </h4>
                      <p className="flex items-center gap-1 text-xs text-stone-500"><MapPin className="h-3 w-3 shrink-0" />{[stop.spot.barangay, "Naawan"].filter(Boolean).join(", ")}</p>
                      {stop.availableActivities.length > 0 && (
                        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-stone-600">
                          {stop.availableActivities.slice(0, 3).map((a) => <span key={a.id} className="inline-flex items-center gap-1"><Ticket className="h-3 w-3 text-emerald-600" />{a.name}</span>)}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-start gap-1">
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-center">
                        <p className="text-[10px] font-medium text-emerald-800">Entrance Fee</p>
                        <p className="text-base font-extrabold text-emerald-800">{stop.entranceCost > 0 ? formatCurrency(stop.entranceCost) : "FREE"}</p>
                      </div>
                      {editState && (
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button type="button" disabled={disabled} aria-label={`More options for ${stop.spot.name}`}
                              className="print-hidden flex h-8 w-8 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 disabled:opacity-40">
                              <MoreVertical className="h-4 w-4" />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {/* #377: only Remove; reordering and moving days belong to Personalize This Trip */}
                            <DropdownMenuItem className="text-red-600 focus:text-red-700" onClick={() => editState.onRemoveStop(stop.spot.id)}><Trash2 className="mr-2 h-4 w-4" />Remove destination</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2 border-t border-stone-100 px-3 py-3">
                    <HowToGetThere stop={stop} hasOwnVehicle={hasOwnVehicle} />
                    <StopActivities stop={stop} groupSize={groupSize} editState={editState} />
                    {cottageState && <StopCottage stop={stop} cottageState={cottageState} />}
                  </div>
                </article>
              </TimelineRow>
            )
          }

          if (entry.type === "MEAL") {
            const d = entry.dining
            const end = addMinutesToTime12(entry.estimatedTime, 60)
            return (
              <TimelineRow key={`meal-${entry.meal}`} time={<>{entry.estimatedTime} –<br />{end}</>} subLabel="(1 hr)" isLast={isLast}
                marker={<div className="z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#115C35] bg-white text-[#115C35] shadow-sm"><UtensilsCrossed className="h-4 w-4" /></div>}>
                {/* Dining: a neutral suggestion card, never counted in the trip total (#214, #376) */}
                <article aria-label={`${entry.meal}: ${d.name}`} className="flex gap-3 rounded-2xl border border-stone-200 bg-white p-3">
                  {d.coverImage && (
                    <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-[#F5F6F5] sm:h-24 sm:w-36"><Image src={d.coverImage} alt={d.name} fill sizes="144px" className="object-cover" /></div>
                  )}
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-full bg-[#E8F5EE] px-2 py-0.5 text-[10px] font-bold uppercase text-[#115C35]">{entry.meal}</span>
                    <h4 className="mt-0.5 text-base font-bold leading-tight text-stone-900">{d.name}</h4>
                    <p className="text-xs text-stone-600">{[d.cuisine, d.priceRange].filter(Boolean).join(" · ")}</p>
                    {d.address && <p className="text-xs text-stone-500">{d.address}</p>}
                    <p className="mt-1 text-xs">
                      <span className="font-bold text-[#202520]">{formatCurrency(d.estimatedCostPerPerson)}/person</span>
                      <span className="text-stone-500"> · est. {formatCurrency(d.estimatedCostPerPerson * groupSize)} for the group</span>
                    </p>
                    <p className="mt-0.5 text-[11px] font-semibold text-[#D97706]">Suggested meal — not included in the trip total</p>
                    {/* #376: clearly visible outlined buttons */}
                    <div className="print-hidden mt-2 flex flex-wrap gap-2">
                      {d.slug && d.diningId && <Link href={`/dining/${d.slug}`} target="_blank" className={OUTLINE_BTN}><Store className="h-3.5 w-3.5" />View dining page</Link>}
                      {(d.menuImages?.length || d.menuImage) && <MenuPhotos name={d.name} urls={d.menuImages?.length ? d.menuImages : [d.menuImage!]} />}
                    </div>
                  </div>
                  {editState && (
                    <div className="shrink-0">
                      <ChangePicker label={`Other ${entry.meal.toLowerCase()} options`} buttonLabel="Change Dining" icon={UtensilsCrossed}
                        options={editState.diningOptions[entry.meal] ?? []} currentKey={d.diningId ?? null} getKey={(o) => o.diningId ?? null} disabled={disabled}
                        onPick={(diningId) => editState.onChangeMeal(dayNumber, entry.meal, diningId)}
                        renderOption={(o) => (<><span className="text-xs font-semibold text-stone-800">{o.name}</span><span className="text-[10px] text-stone-500">{formatCurrency(o.estimatedCostPerPerson)}/person{o.cuisine ? ` · ${o.cuisine}` : ""}</span></>)} />
                    </div>
                  )}
                </article>
              </TimelineRow>
            )
          }

          // Accommodation check-in (end of day) / check-out (start of next day)
          const isCheckin = entry.type === "ACCOMMODATION_CHECKIN"
          const acc = entry.accommodation
          // A check-out belongs to the previous night's stay.
          const night = isCheckin ? dayNumber : dayNumber - 1
          return (
            <TimelineRow key={`${entry.type}-${night}`} time={entry.estimatedTime} subLabel={isCheckin ? "Check-in" : "Check-out"} isLast={isLast}
              marker={<div className="z-10 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#115C35] bg-white text-[#115C35] shadow-sm">{isCheckin ? <BedDouble className="h-4 w-4" /> : <LogOut className="h-4 w-4" />}</div>}>
              {/* Accommodation: a neutral card, counted in the estimated total (#214, #376) */}
              <article aria-label={`${isCheckin ? "Check-in" : "Check-out"}: ${acc.name}`} className="flex flex-wrap gap-3 rounded-2xl border border-stone-200 bg-white p-3">
                {isCheckin && acc.coverImage && (
                  <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-xl bg-[#F5F6F5] sm:h-24 sm:w-36"><Image src={acc.coverImage} alt={acc.name} fill sizes="144px" className="object-cover" /></div>
                )}
                <div className="min-w-0 flex-1">
                  <span className="inline-block rounded-full bg-[#E8F5EE] px-2 py-0.5 text-[10px] font-bold uppercase text-[#115C35]">{isCheckin ? "Accommodation" : "Check-out"}</span>
                  <h4 className="mt-0.5 text-base font-bold leading-tight text-stone-900">{acc.name}</h4>
                  <p className="text-xs text-stone-600">{[acc.roomTypeName, acc.address].filter(Boolean).join(" · ")}</p>
                  {isCheckin ? (
                    <p className="mt-1 text-xs"><span className="font-bold text-[#202520]">{formatCurrency(acc.pricePerNight)}/night</span>
                      <span className="text-stone-500"> · est. {formatCurrency(acc.pricePerNight)} for night {night}{acc.numberOfNights > 1 ? ` (${formatCurrency(acc.totalCost)} for ${acc.numberOfNights} nights)` : ""}</span></p>
                  ) : (
                    <p className="mt-1 text-xs text-stone-500">Checking out after night {night}</p>
                  )}
                  {acc.slug && <Link href={`/accommodations/${acc.slug}`} target="_blank" className={cn(OUTLINE_BTN, "print-hidden mt-2")}><Hotel className="h-3.5 w-3.5" />View accommodation page</Link>}
                </div>
                {isCheckin && editState && (
                  <div className="shrink-0">
                    <ChangePicker label={`Other places to stay (night ${night})`} buttonLabel="Change Accommodation" icon={Hotel}
                      options={editState.accommodationOptions} currentKey={acc.id} getKey={(o) => o.id} disabled={disabled}
                      onPick={(id) => editState.onChangeAccommodation(night, id)}
                      renderOption={(o) => (<><span className="text-xs font-semibold text-stone-800">{o.name}</span><span className="text-[10px] text-stone-500">{o.roomTypeName} · {formatCurrency(o.pricePerNight)}/night</span></>)} />
                  </div>
                )}
              </article>
            </TimelineRow>
          )
        })}

        {/* Day Summary — only for multi-day trips (#214) */}
        {multiDay && <section aria-label={`Day ${dayNumber} Summary`} className="mt-5 rounded-xl border border-[#cfe9da] bg-[#E8F5EE] px-4 py-3">
          <p className="mb-2 text-xs font-bold text-[#202520]">Day {dayNumber} Summary</p>
          <dl className="grid grid-cols-3 sm:grid-cols-5 gap-2 text-center">
            {[
              ["Places", String(stops.length)],
              ["Distance", `${totalDist.toFixed(1)} km`],
              ["Entrance Fees", formatCurrency(totalEntrance)],
              ["Activities", formatCurrency(totalActivities)],
              ["Est. Day Cost", formatCurrency(total)],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[10px] font-medium uppercase text-stone-500">{label}</dt>
                <dd className={cn("mt-0.5 text-sm font-bold", label === "Est. Day Cost" ? "text-[#115C35]" : "text-[#202520]")}>{value}</dd>
              </div>
            ))}
          </dl>
        </section>}
      </div>
    </div>
  )
}

// ─── Main ItineraryDayCard ────────────────────────────────────────────────────

interface ItineraryDayCardProps {
  multiDay?: boolean
  day: GeneratedDay
  groupSize: number
  date: string | null
  startingLocation?: string
  originTravelGuide?: OriginTravelGuide | null
  theme?: DayTheme
  isExpanded: boolean
  onToggle: () => void
  cottageState?: CottageState
  editState?: EditState
  /** Own vehicle: legs show the ride without a fare. */
  hasOwnVehicle?: boolean
}

export function ItineraryDayCard({
  multiDay,
  day,
  groupSize,
  date,
  startingLocation,
  originTravelGuide,
  theme,
  isExpanded,
  onToggle,
  cottageState,
  editState,
  hasOwnVehicle,
}: ItineraryDayCardProps) {
  if (!isExpanded) {
    return <CollapsedDayRow day={day} groupSize={groupSize} date={date} theme={theme} onClick={onToggle} />
  }

  return (
    <ExpandedDay
      multiDay={multiDay}
      day={day}
      groupSize={groupSize}
      date={date}
      startingLocation={startingLocation}
      originTravelGuide={originTravelGuide}
      theme={theme}
      onCollapse={onToggle}
      cottageState={cottageState}
      editState={editState}
      hasOwnVehicle={hasOwnVehicle}
    />
  )
}
