"use client"

import { useState, useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import Link from "next/link"
import {
  CalendarDays, MapPin, Users, Wallet,
  LocateFixed, ChevronRight, UtensilsCrossed, Car, CheckCircle2,
  Minus, Plus, Lightbulb, Home, Plane, ExternalLink, MapPinned, Sparkles,
  type LucideIcon,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DatePicker } from "@/components/ui/date-picker"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { tripDetailsSchema, type TripDetailsInput } from "@/lib/validations/itinerary.schema"
import { LocationPickerModal } from "./location-picker-modal"
import { formatCurrency } from "@/lib/utils/format"
import { cn } from "@/lib/utils"
import { isWithinNaawan, NAAWAN_BOUNDARY_ERROR, NAAWAN_VIEWBOX } from "@/lib/utils/geo"

interface TripDetailsFormProps {
  defaultValues?: Partial<TripDetailsInput>
  onNext: (data: TripDetailsInput) => void
  /** Cities with a published Travel Guide, for the "Coming from Outside Naawan" path. */
  travelGuideCities?: string[]
}

const NAAWAN_BUS_TERMINAL_MAPS_DESTINATION = "Naawan Bus Terminal, Naawan, Misamis Oriental, Philippines"

function buildGoogleMapsDirectionsUrl(origin: string): string {
  const params = new URLSearchParams({
    api: "1",
    origin,
    destination: NAAWAN_BUS_TERMINAL_MAPS_DESTINATION,
  })
  return `https://www.google.com/maps/dir/?${params.toString()}`
}

// ─── Sidebar live preview ──────────────────────────────────────────────────────

function TripSummarySidebar({
  startDate,
  numberOfDays,
  adultCount,
  childCount,
  seniorCount,
  budget,
  includeMeals,
  includeCottage,
  includeAccommodation,
  hasOwnVehicle,
}: {
  startDate?: string
  numberOfDays: number
  adultCount: number
  childCount: number
  seniorCount: number
  budget: number
  includeMeals: boolean
  includeCottage: boolean
  includeAccommodation: boolean
  hasOwnVehicle: boolean
}) {
  const totalTravelers = adultCount + childCount + seniorCount
  const estimatedTotal = budget

  const formatDateDisplay = (dateStr?: string) => {
    if (!dateStr) return "Not selected"
    try {
      return new Date(dateStr).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })
    } catch { return dateStr }
  }

  const transportLabel = hasOwnVehicle ? "Private vehicle" : "Local transport (registered fares)"

  return (
    <div className="space-y-4">
      {/* Trip Summary card */}
      <div className="rounded-2xl border border-stone-200 bg-white shadow-sm overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-3 border-b border-stone-100 bg-violet-50">
          <Sparkles className="h-4 w-4 text-violet-600" />
          <p className="flex-1 text-sm font-bold text-violet-800 uppercase tracking-wide">Trip Summary</p>
          <MapPinned aria-hidden className="h-8 w-8 text-rose-500" strokeWidth={1.8} />
        </div>
        <div className="px-5 py-4 space-y-3">
          {[
            { icon: <CalendarDays className="h-3.5 w-3.5 text-violet-400" />, label: "Start Date", value: formatDateDisplay(startDate) },
            { icon: <svg className="h-3.5 w-3.5 text-violet-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>, label: "Days", value: `${numberOfDays} day${numberOfDays !== 1 ? "s" : ""}` },
            { icon: <Users className="h-3.5 w-3.5 text-violet-400" />, label: "Travelers", value: `${totalTravelers} (${adultCount}A${childCount ? `, ${childCount}C` : ""}${seniorCount ? `, ${seniorCount}S` : ""})` },
            { icon: <Wallet className="h-3.5 w-3.5 text-violet-400" />, label: "Budget", value: budget > 0 ? formatCurrency(budget) : "—" },
            { icon: <UtensilsCrossed className="h-3.5 w-3.5 text-violet-400" />, label: "Meal Suggestions", value: includeMeals ? "Yes" : "No" },
            { icon: <Car className="h-3.5 w-3.5 text-violet-400" />, label: "Transport", value: transportLabel },
            { icon: <Home className="h-3.5 w-3.5 text-violet-400" />, label: "Cottage Recommendation", value: includeCottage ? "Enabled" : "Disabled" },
            { icon: <Home className="h-3.5 w-3.5 text-violet-400" />, label: "Overnight Stay", value: includeAccommodation ? "Enabled" : "Disabled" },
          ].map(({ icon, label, value }) => (
            <div key={label} className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs text-stone-500">
                {icon}
                <span>{label}</span>
              </div>
              <p className="text-xs font-semibold text-stone-800 text-right max-w-[120px] truncate">{value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Estimated Add-ons */}
      {includeCottage && (
        <div className="rounded-2xl border border-stone-200 bg-white shadow-sm p-5">
          <p className="text-xs font-bold text-stone-600 uppercase tracking-wide mb-3">Estimated Add-ons</p>
          <div className="flex items-center justify-between text-xs text-stone-500">
            <span>Cottage Rental</span>
            <span className="font-semibold text-amber-600">To be selected</span>
          </div>
        </div>
      )}

      {/* Estimated Total Budget */}
      <div className="relative rounded-2xl border border-violet-200 bg-violet-50 p-5 overflow-hidden">
        <Wallet aria-hidden className="absolute right-4 top-1/2 -translate-y-1/2 h-14 w-14 text-violet-300" strokeWidth={1.5} />
        <p className="text-xs font-bold text-violet-600 uppercase tracking-wide mb-2">Est. Total Budget</p>
        <p className="text-3xl font-extrabold text-violet-700">{estimatedTotal > 0 ? formatCurrency(estimatedTotal) : "—"}</p>
        <p className="text-xs text-violet-500 mt-0.5">(Estimated)</p>
      </div>

      {/* Tip */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <div className="flex items-start gap-2">
          <Lightbulb className="h-4 w-4 text-amber-500 mt-0.5 shrink-0" />
          <div>
            <p className="text-xs font-bold text-amber-700 mb-1">Tip</p>
            <p className="text-xs text-amber-600 leading-relaxed">
              You can adjust these details later before generating your itinerary.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Main Form ────────────────────────────────────────────────────────────────

export function TripDetailsForm({ defaultValues, onNext, travelGuideCities = [] }: TripDetailsFormProps) {
  const [locating, setLocating] = useState(false)
  const [gpsLocation, setGpsLocation] = useState<string | null>(null)
  const [mapModalOpen, setMapModalOpen] = useState(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [checkingTypedLocation, setCheckingTypedLocation] = useState(false)

  // "Where are you starting from?" is purely a guidance step — the itinerary
  // itself always starts from an in-Naawan point (startingLocation below),
  // regardless of which path the tourist picks here.
  // Seeded from a previously chosen originCity so "Back to Trip Details"
  // shows the same branch the hidden form value will still generate with.
  const initialOriginCity = defaultValues?.originCity ?? ""
  const [arrivalMode, setArrivalMode] = useState<"naawan" | "outside">(initialOriginCity ? "outside" : "naawan")
  const [outsideSubMode, setOutsideSubMode] = useState<"city" | "other" | null>(initialOriginCity ? "city" : null)
  const [outsideCity, setOutsideCity] = useState(initialOriginCity)
  const [outsideOtherLocation, setOutsideOtherLocation] = useState("")

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(tripDetailsSchema),
    defaultValues: {
      numberOfDays: 1,
      adultCount: 1,
      childCount: 0,
      seniorCount: 0,
      budget: 1000,
      includeMeals: false,
      includeAccommodation: false,
      pace: "BALANCED",
      hasOwnVehicle: false,
      ...defaultValues,
    },
  })

  const hasOwnVehicle = watch("hasOwnVehicle") ?? false
  const preferredTransport = watch("preferredTransport")
  const budget = watch("budget") ?? 0
  const adultCount = watch("adultCount") ?? 1
  const childCount = watch("childCount") ?? 0
  const seniorCount = watch("seniorCount") ?? 0
  const groupSize = adultCount + childCount + seniorCount
  const numberOfDays = watch("numberOfDays") ?? 1
  const includeMeals = watch("includeMeals") ?? false
  const includeCottage = watch("includeCottage") ?? false
  const includeAccommodation = watch("includeAccommodation") ?? false
  const startDate = watch("startDate")
  const startingLocationText = watch("startingLocation")
  const startingLat = watch("startingLat")
  const startingLng = watch("startingLng")

  // Free-typed locations (no pin/GPS coordinates yet) get forward-geocoded
  // and checked against Naawan's actual boundary — the map pin and GPS paths
  // already validate coordinates directly, so this only needs to cover
  // typing. Debounced so it doesn't fire a request on every keystroke.
  useEffect(() => {
    if (gpsLocation || startingLat != null || !startingLocationText || startingLocationText.trim().length < 3) {
      return
    }
    let cancelled = false
    const timer = setTimeout(async () => {
      setCheckingTypedLocation(true)
      try {
        const viewbox = `${NAAWAN_VIEWBOX.minLng},${NAAWAN_VIEWBOX.maxLat},${NAAWAN_VIEWBOX.maxLng},${NAAWAN_VIEWBOX.minLat}`
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(startingLocationText)}&format=json&viewbox=${viewbox}&bounded=0&limit=1`,
          { headers: { "Accept-Language": "en" } }
        )
        const results = await res.json() as { lat: string; lon: string }[]
        if (cancelled) return
        if (results.length > 0) {
          const lat = Number(results[0].lat)
          const lng = Number(results[0].lon)
          if (!isWithinNaawan(lat, lng)) {
            setLocationError(NAAWAN_BOUNDARY_ERROR)
            setValue("startingLat", undefined)
            setValue("startingLng", undefined)
          } else {
            setLocationError(null)
            setValue("startingLat", lat)
            setValue("startingLng", lng)
          }
        }
        // No match found — can't verify, so don't block a plausible label
        // like "My Hotel" that Nominatim simply won't resolve.
      } catch {
        // Network hiccup — don't block typing on a transient failure.
      }
      if (!cancelled) setCheckingTypedLocation(false)
    }, 700)
    return () => { cancelled = true; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startingLocationText])

  const minBudget = groupSize * numberOfDays * 500
  const maxBudget = groupSize * numberOfDays * 3000
  const budgetPercent = budget > 0 && maxBudget > 0
    ? Math.min(100, Math.round((budget / maxBudget) * 100))
    : 0
  const budgetLabel =
    budget <= 0 ? null
    : budget < minBudget ? "Low Budget"
    : budget < maxBudget * 0.7 ? "Healthy Budget"
    : budget < maxBudget ? "Comfortable Budget"
    : "Premium Budget"

  function onSubmit(data: unknown) {
    onNext(data as TripDetailsInput)
  }

  function handleGPS() {
    if (!navigator.geolocation) return
    setLocating(true)
    setLocationError(null)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        if (!isWithinNaawan(latitude, longitude)) {
          setLocationError(NAAWAN_BOUNDARY_ERROR)
          setLocating(false)
          return
        }
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json`,
            { headers: { "Accept-Language": "en" } }
          )
          const data = await res.json() as { display_name?: string; address?: { village?: string; town?: string; city?: string; county?: string; state?: string } }
          const addr = data.address
          const readable = addr
            ? [addr.village ?? addr.town ?? addr.city, addr.county ?? addr.state].filter(Boolean).join(", ")
            : data.display_name ?? `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
          const loc = readable || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
          setGpsLocation(loc)
          setValue("startingLocation", loc, { shouldValidate: true })
          setValue("startingLat", latitude)
          setValue("startingLng", longitude)
        } catch {
          const loc = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
          setGpsLocation(loc)
          setValue("startingLocation", loc, { shouldValidate: true })
          setValue("startingLat", latitude)
          setValue("startingLng", longitude)
        }
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 }
    )
  }

  // ─── Section header ──────────────────────────────────────
  // Numbered header with a small illustration on the right (Revision Report v2 §9.4 concept)
  const SectionHeader = ({ num, label, sub, color, art: Art }: { num: string; label: string; sub: string; color: string; art?: LucideIcon }) => (
    <div className={`flex items-center gap-3 px-5 py-4 border-b border-stone-100`}>
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-bold text-sm text-white shadow-sm`} style={{ backgroundColor: color }}>
        {num}
      </div>
      <div className="flex-1">
        <p className={`text-sm font-extrabold uppercase tracking-wide`} style={{ color }}>{label}</p>
        <p className="text-xs text-stone-500">{sub}</p>
      </div>
      {Art && (
        <span aria-hidden className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl" style={{ backgroundColor: `${color}1a` }}>
          <Art className="h-7 w-7" style={{ color }} strokeWidth={1.8} />
        </span>
      )}
    </div>
  )

  return (
    <form
      onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])}
      noValidate
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_320px] gap-6 items-start">

        {/* ── LEFT: Form sections ──────────────────────────── */}
        <div className="space-y-4">

          {/* 1. Trip Schedule */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <SectionHeader num="1" label="Trip Schedule" sub="When will you be visiting Naawan?" color="#059669" art={CalendarDays} />
            <div className="p-5 space-y-5">
              {/* Date + Days row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-xs font-bold text-stone-600 uppercase tracking-wide">
                    Travel Start Date <span className="text-red-500">*</span>
                  </Label>
                  <Controller
                    name="startDate"
                    control={control}
                    render={({ field }) => (
                      <DatePicker
                        value={field.value}
                        onChange={(v) => field.onChange(v ?? "")}
                        placeholder="Select start date"
                        minDate={new Date()}
                      />
                    )}
                  />
                  {errors.startDate && (
                    <p className="text-xs text-red-600">⚠ Please pick a start date.</p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-xs font-bold text-stone-600 uppercase tracking-wide">
                    Number of Days <span className="text-red-500">*</span>
                  </Label>
                  <Controller
                    name="numberOfDays"
                    control={control}
                    render={({ field }) => (
                      <div className="space-y-3">
                        {/* +/- counter */}
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => field.onChange(Math.max(1, (field.value ?? 1) - 1))}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 transition-colors disabled:opacity-40"
                            disabled={(field.value ?? 1) <= 1}
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <div className="flex-1 text-center rounded-xl border border-stone-200 bg-white h-10 flex items-center justify-center">
                            <span className="text-sm font-bold text-stone-900">{field.value ?? 1} day{(field.value ?? 1) !== 1 ? "s" : ""}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => field.onChange(Math.min(7, (field.value ?? 1) + 1))}
                            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 transition-colors disabled:opacity-40"
                            disabled={(field.value ?? 1) >= 7}
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                        {/* Slider */}
                        <input
                          type="range"
                          min={1}
                          max={7}
                          step={1}
                          value={field.value ?? 1}
                          onChange={(e) => field.onChange(Number(e.target.value))}
                          className="w-full h-2 rounded-full appearance-none bg-stone-200 accent-violet-600 cursor-pointer"
                          style={{
                            background: `linear-gradient(to right, #7c3aed ${(((field.value ?? 1) - 1) / 6) * 100}%, #e7e5e4 ${(((field.value ?? 1) - 1) / 6) * 100}%)`
                          }}
                        />
                        <div className="flex items-center justify-between text-[10px] text-stone-400">
                          <span>1 day</span><span>7 days</span>
                        </div>
                      </div>
                    )}
                  />
                  {errors.numberOfDays && (
                    <p className="text-xs text-red-600">{errors.numberOfDays.message as string}</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Starting Location */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <SectionHeader num="2" label="Starting Location" sub="Where will your journey begin?" color="#2563eb" art={MapPinned} />
            <div className="p-5 space-y-5">
              {/* Branch: already in Naawan vs. coming from elsewhere. Pure
                  guidance — either path ends at the same in-Naawan picker
                  below, since the itinerary itself must start within Naawan. */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setArrivalMode("naawan")
                    setValue("originCity", undefined)
                  }}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border-2 px-4 py-3 text-left transition-colors",
                    arrivalMode === "naawan"
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-stone-200 hover:border-emerald-200"
                  )}
                >
                  <Home className={cn("h-4.5 w-4.5 shrink-0", arrivalMode === "naawan" ? "text-emerald-600" : "text-stone-400")} />
                  <span className="text-sm font-semibold text-stone-900">I&apos;m Already in Naawan</span>
                </button>
                <button
                  type="button"
                  onClick={() => setArrivalMode("outside")}
                  className={cn(
                    "flex items-center gap-2.5 rounded-xl border-2 px-4 py-3 text-left transition-colors",
                    arrivalMode === "outside"
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-stone-200 hover:border-emerald-200"
                  )}
                >
                  <Plane className={cn("h-4.5 w-4.5 shrink-0", arrivalMode === "outside" ? "text-emerald-600" : "text-stone-400")} />
                  <span className="text-sm font-semibold text-stone-900">I&apos;m Coming from Outside Naawan</span>
                </button>
              </div>

              {arrivalMode === "outside" && (
                <div className="rounded-xl border border-sky-100 bg-sky-50/60 p-4 space-y-3">
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setOutsideSubMode("city")}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors",
                        outsideSubMode === "city"
                          ? "bg-sky-600 text-white border-sky-600"
                          : "bg-white text-stone-600 border-stone-200 hover:border-sky-300"
                      )}
                    >
                      Major City
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOutsideSubMode("other")
                        setOutsideCity("")
                        setValue("originCity", undefined)
                      }}
                      className={cn(
                        "rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors",
                        outsideSubMode === "other"
                          ? "bg-sky-600 text-white border-sky-600"
                          : "bg-white text-stone-600 border-stone-200 hover:border-sky-300"
                      )}
                    >
                      Other Location
                    </button>
                  </div>

                  {outsideSubMode === "city" && (
                    <div className="space-y-2">
                      {travelGuideCities.length > 0 ? (
                        <>
                          <select
                            value={outsideCity}
                            onChange={(e) => {
                              setOutsideCity(e.target.value)
                              setValue("originCity", e.target.value || undefined)
                            }}
                            className="w-full h-10 rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-900"
                          >
                            <option value="">Select a city…</option>
                            {travelGuideCities.map((city) => (
                              <option key={city} value={city}>{city}</option>
                            ))}
                          </select>
                          {outsideCity && (
                            <Link
                              href={`/travel-guide?city=${encodeURIComponent(outsideCity)}`}
                              target="_blank"
                              className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
                            >
                              View Travel Guide from {outsideCity}
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-stone-500">No major-city travel guides are available yet.</p>
                      )}
                    </div>
                  )}

                  {outsideSubMode === "other" && (
                    <div className="space-y-2">
                      <Input
                        value={outsideOtherLocation}
                        onChange={(e) => setOutsideOtherLocation(e.target.value)}
                        placeholder="Type your city or municipality (e.g. Iligan City)"
                        className="h-10 text-sm bg-white"
                      />
                      {outsideOtherLocation.trim().length > 1 && (
                        <a
                          href={buildGoogleMapsDirectionsUrl(outsideOtherLocation.trim())}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline"
                        >
                          View Directions on Google Maps
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  )}

                  <p className="text-xs text-stone-500 pt-1 border-t border-sky-100">
                    Once you&apos;ve arrived in Naawan, confirm your starting point below to continue.
                  </p>
                </div>
              )}

              <div className="relative flex items-center gap-2">
                <Controller
                  name="startingLocation"
                  control={control}
                  render={({ field }) => (
                    <div className="relative flex-1">
                      <Input
                        {...field}
                        value={gpsLocation ?? field.value ?? ""}
                        onChange={(e) => {
                          if (gpsLocation) setGpsLocation(null)
                          field.onChange(e.target.value)
                          setValue("startingLat", undefined)
                          setValue("startingLng", undefined)
                        }}
                        placeholder="Type your current location (e.g., Naawan Bus Terminal, My Hotel)"
                        className="h-11 text-base pr-10"
                      />
                      {(gpsLocation ?? field.value) ? (
                        <button
                          type="button"
                          onClick={() => { setGpsLocation(null); field.onChange(""); setValue("startingLocation", "", { shouldValidate: false }) }}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                        >
                          <span className="text-xs">✕</span>
                        </button>
                      ) : null}
                    </div>
                  )}
                />
                <button
                  type="button"
                  onClick={handleGPS}
                  disabled={locating}
                  title="Use my current location"
                  className="flex items-center justify-center h-11 w-11 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors disabled:opacity-60 shrink-0"
                >
                  <LocateFixed className={`h-4 w-4 ${locating ? "animate-spin" : ""}`} />
                </button>
                <button
                  type="button"
                  onClick={() => setMapModalOpen(true)}
                  title="Pin location on map"
                  className="flex items-center justify-center h-11 w-11 rounded-xl border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 transition-colors shrink-0"
                >
                  <MapPin className="h-4 w-4" />
                </button>
              </div>
              <LocationPickerModal
                open={mapModalOpen}
                onClose={() => setMapModalOpen(false)}
                onConfirm={(label, lat, lng) => {
                  setLocationError(null)
                  setGpsLocation(label)
                  setValue("startingLocation", label, { shouldValidate: true })
                  setValue("startingLat", lat)
                  setValue("startingLng", lng)
                }}
              />
              <p className="text-xs text-stone-400">
                Naawan-based starting points only. Use the pin or GPS button to select on the map.
              </p>
              {checkingTypedLocation && !locationError && (
                <p className="text-xs text-stone-400 animate-pulse">Checking location…</p>
              )}
              {locationError && (
                <p className="text-xs text-amber-700 flex items-center gap-1">
                  {locationError}
                </p>
              )}
              {errors.startingLocation && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  ⚠ Please enter or pin your starting location.
                </p>
              )}
            </div>
          </div>

          {/* 3. Group & Budget */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <SectionHeader num="3" label="Group & Budget" sub="Tell us about your group and budget" color="#ea580c" art={Users} />
            <div className="p-5 space-y-5">
              {/* Travel Group */}
              <div className="space-y-2">
                <Label className="text-xs font-bold text-stone-600 uppercase tracking-wide">
                  Travel Group <span className="text-red-500">*</span>
                </Label>
                <div className="space-y-2">
                  {(
                    [
                      { name: "adultCount" as const, label: "Adults", sub: "13 years old and above", min: 1 },
                      { name: "childCount" as const, label: "Children", sub: "3 – 12 years old", min: 0 },
                      { name: "seniorCount" as const, label: "Senior / PWD", sub: "Senior citizen or Persons with Disability", min: 0 },
                    ]
                  ).map(({ name, label, sub, min }) => (
                    <Controller
                      key={name}
                      name={name}
                      control={control}
                      render={({ field }) => (
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2.5">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-stone-800">{label}</p>
                            <p className="text-[11px] text-stone-400 truncate">{sub}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => field.onChange(Math.max(min, (field.value ?? min) - 1))}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 transition-colors disabled:opacity-40"
                              disabled={(field.value ?? min) <= min}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-6 text-center text-sm font-bold text-stone-900">{field.value ?? min}</span>
                            <button
                              type="button"
                              onClick={() => field.onChange(Math.min(200, (field.value ?? min) + 1))}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-100 transition-colors"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      )}
                    />
                  ))}
                </div>
                <div className="flex items-center justify-between rounded-xl bg-amber-50 border border-amber-100 px-3 py-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-700">
                    <Users className="h-3.5 w-3.5" />
                    Total Travelers
                  </div>
                  <span className="text-sm font-bold text-amber-800">{groupSize} {groupSize === 1 ? "Person" : "Persons"}</span>
                </div>
                {(errors.adultCount || errors.childCount || errors.seniorCount) && (
                  <p className="text-xs text-red-600">
                    {(errors.adultCount ?? errors.childCount ?? errors.seniorCount)?.message as string}
                  </p>
                )}
              </div>

              {/* Budget */}
              <div className="space-y-2">
                <Label htmlFor="budget" className="text-xs font-bold text-stone-600 uppercase tracking-wide">
                  Total Budget (PHP) <span className="text-red-500">*</span>
                </Label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-semibold text-base">₱</span>
                  <Input
                    id="budget"
                    type="number"
                    min="1"
                    step="100"
                    placeholder="5000"
                    className="h-11 pl-8 text-base"
                    {...register("budget", { valueAsNumber: true })}
                  />
                </div>
                {errors.budget && (
                  <p className="text-xs text-red-600">{errors.budget.message as string}</p>
                )}
              </div>

              {/* Include Meals */}
              <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
                    <UtensilsCrossed className="h-4 w-4 text-amber-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-stone-800">Include Meal Recommendations</p>
                    <p className="text-xs text-stone-500">Show breakfast, lunch, and dinner suggestions</p>
                  </div>
                </div>
                <Controller
                  name="includeMeals"
                  control={control}
                  render={({ field }) => (
                    <Switch checked={field.value ?? false} onCheckedChange={field.onChange} />
                  )}
                />
              </div>
              {includeMeals && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Dining suggestions will be included in your itinerary results. Meal costs are not
                  included in the estimated budget.
                </p>
              )}

              {/* Budget health */}
              {budgetLabel && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-emerald-700">{budgetLabel} Guide</span>
                    <span className="text-xs text-emerald-600">{budgetPercent}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
                    <div className="h-full rounded-full bg-emerald-500 transition-all duration-300" style={{ width: `${budgetPercent}%` }} />
                  </div>
                  <div className="flex items-center justify-between text-xs text-emerald-600">
                    <span>₱{Math.round(budget / numberOfDays).toLocaleString()} / day</span>
                    <span>For {groupSize} {groupSize === 1 ? "person" : "people"} × {numberOfDays} {numberOfDays === 1 ? "day" : "days"}</span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 4. Accommodation / Cottage Preference */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <SectionHeader num="4" label="Accommodation / Cottage Preference" sub="Would you like cottage rental recommendations for destinations that offer cottages?" color="#d97706" art={Home} />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setValue("includeCottage", true)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 transition-all cursor-pointer",
                    includeCottage
                      ? "border-amber-500 bg-amber-50 text-amber-700"
                      : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300"
                  )}
                >
                  <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", includeCottage ? "bg-amber-100" : "bg-stone-100")}>
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-semibold leading-tight">Yes, recommend cottages</p>
                    <p className="text-[11px] opacity-70 mt-0.5">Show available cottage options for resorts</p>
                  </div>
                  {includeCottage && <CheckCircle2 className="h-4 w-4 text-amber-600" />}
                </button>

                <button
                  type="button"
                  onClick={() => setValue("includeCottage", false)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 transition-all cursor-pointer",
                    !includeCottage
                      ? "border-stone-400 bg-stone-50 text-stone-700"
                      : "border-stone-200 bg-stone-50 text-stone-500 hover:border-stone-300"
                  )}
                >
                  <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", !includeCottage ? "bg-stone-200" : "bg-stone-100")}>
                    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-semibold leading-tight">No, skip cottage</p>
                    <p className="text-[11px] opacity-70 mt-0.5">Skip cottage rental options in the itinerary</p>
                  </div>
                  {!includeCottage && <CheckCircle2 className="h-4 w-4 text-stone-500" />}
                </button>
              </div>
              {includeCottage && (
                <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2.5 flex items-center gap-2">
                  <span className="text-amber-400">ℹ</span>
                  You can add or remove cottage rental later before generating your itinerary.
                </p>
              )}

              <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 mt-1">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100">
                    <Home className="h-4 w-4 text-sky-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-stone-800">Staying Overnight?</p>
                    <p className="text-xs text-stone-500">Include an accommodation suggestion and its cost in your budget</p>
                  </div>
                </div>
                <Controller
                  name="includeAccommodation"
                  control={control}
                  render={({ field }) => (
                    <Switch checked={field.value ?? false} onCheckedChange={field.onChange} />
                  )}
                />
              </div>
              {includeAccommodation && (
                <p className="text-xs text-sky-700 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                  A recommended place to stay will be added to your results, and its cost will count toward your total budget.
                </p>
              )}
            </div>
          </div>

          {/* 5. Transportation */}
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
            <SectionHeader num="5" label="Vehicle & Transport" sub="How would you like to travel around Naawan?" color="#7c3aed" art={Car} />
            <div className="p-5 space-y-4">
              {/* Yes/No cards */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setValue("hasOwnVehicle", false)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 transition-all cursor-pointer",
                    !hasOwnVehicle
                      ? "border-violet-500 bg-violet-50 text-violet-700"
                      : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300"
                  )}
                >
                  <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", !hasOwnVehicle ? "bg-violet-100" : "bg-stone-100")}>
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold leading-tight">Use local transport</p>
                    <p className="text-[11px] opacity-70 mt-0.5">Priced from registered fare routes</p>
                  </div>
                  {!hasOwnVehicle && <CheckCircle2 className="h-4 w-4 text-violet-600" />}
                </button>

                <button
                  type="button"
                  onClick={() => setValue("hasOwnVehicle", true)}
                  className={cn(
                    "flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-4 transition-all cursor-pointer",
                    hasOwnVehicle
                      ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                      : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300"
                  )}
                >
                  <div className={cn("flex h-9 w-9 items-center justify-center rounded-xl", hasOwnVehicle ? "bg-emerald-100" : "bg-stone-100")}>
                    <Car className="h-5 w-5" />
                  </div>
                  <div className="text-center">
                    <p className="text-sm font-semibold leading-tight">No, I&apos;ll arrange my own</p>
                    <p className="text-[11px] opacity-70 mt-0.5">Skip transport pricing</p>
                  </div>
                  {hasOwnVehicle && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                </button>
              </div>

              {/* Preferred transport type */}
              {!hasOwnVehicle && (
                <div className="space-y-2">
                  <p className="text-xs text-violet-700 bg-violet-50 border border-violet-100 rounded-xl px-3 py-2.5 flex items-center gap-2">
                    <span className="text-violet-400">ℹ</span>
                    Fares between destinations come from registered transportation routes, not estimates.
                  </p>
                  <p className="text-xs font-bold text-stone-600 uppercase tracking-wide">Preferred Transport Type (optional)</p>
                  <div className="flex flex-wrap gap-2">
                    {(["TRICYCLE", "HABAL_HABAL", "JEEPNEY", "VAN", "WALKING"] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setValue("preferredTransport", preferredTransport === type ? undefined : type)}
                        className={cn(
                          "rounded-xl border-2 px-3 py-2 text-xs font-semibold transition-all capitalize",
                          preferredTransport === type
                            ? "border-violet-500 bg-violet-50 text-violet-700"
                            : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
                        )}
                      >
                        {type.replace("_", "-").toLowerCase()}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Submit buttons */}
          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl px-6 h-12 text-base text-stone-600"
              onClick={() => window.history.back()}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 rounded-xl bg-violet-600 hover:bg-violet-700 text-white h-12 text-base font-semibold"
              size="lg"
              disabled={!!locationError}
            >
              Next: Choose Theme
              <ChevronRight className="ml-2 h-5 w-5" />
            </Button>
          </div>
        </div>

        {/* ── RIGHT: Sidebar ───────────────────────────────── */}
        <div className="hidden lg:block lg:sticky lg:top-6">
          <TripSummarySidebar
            startDate={startDate}
            numberOfDays={numberOfDays}
            adultCount={adultCount}
            childCount={childCount}
            seniorCount={seniorCount}
            budget={budget}
            includeMeals={includeMeals}
            includeCottage={includeCottage}
            includeAccommodation={includeAccommodation}
            hasOwnVehicle={hasOwnVehicle}
          />
        </div>
      </div>
    </form>
  )
}
