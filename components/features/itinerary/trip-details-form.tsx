"use client"

import { useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import {
  CalendarDays, MapPin, Users, Wallet, Bus, UtensilsCrossed,
  Zap, Info, ChevronRight, Turtle, Gauge, Flame, LocateFixed,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DatePicker } from "@/components/ui/date-picker"
import { Button } from "@/components/ui/button"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { tripDetailsSchema, type TripDetailsInput } from "@/lib/validations/itinerary.schema"
import { cn } from "@/lib/utils"
import { LocationPickerModal } from "./location-picker-modal"

const NAAWAN_BARANGAYS = [
  "Poblacion (Naawan)",
  "Barangay Linangkuan",
  "Barangay Moog",
  "Barangay Patag",
  "Barangay Kibungsod",
  "Barangay Naawan Upper",
  "Barangay Iponan",
  "Barangay Baluarte",
  "Barangay Manaol",
  "Barangay Gimangpang",
  "Barangay Laguitas",
  "Barangay Lanao",
]

const NEARBY_LOCATIONS = [
  "Cagayan de Oro City",
  "CDO Port / Pier 1",
  "Opol, Misamis Oriental",
  "Tagoloan, Misamis Oriental",
  "Balingasag, Misamis Oriental",
]

const TRANSPORT_OPTIONS = [
  { value: "HABAL_HABAL", label: "Habal-habal", sub: "Motorcycle taxi" },
  { value: "TRICYCLE", label: "Tricycle", sub: "3-wheel ride" },
  { value: "BAJAJ", label: "Bajaj", sub: "Auto-rickshaw" },
  { value: "VAN", label: "Van / Car", sub: "Private vehicle" },
  { value: "WALKING", label: "Walking", sub: "On foot" },
]

const PACE_OPTIONS = [
  {
    value: "RELAXED",
    label: "Relaxed",
    spots: "2 spots/day",
    desc: "Easy pace, more free time",
    icon: Turtle,
    color: "text-sky-600",
    bg: "bg-sky-50",
    border: "border-sky-300",
    activeBg: "bg-sky-600",
  },
  {
    value: "BALANCED",
    label: "Balanced",
    spots: "3 spots/day",
    desc: "Comfortable mix of sights",
    icon: Gauge,
    color: "text-emerald-600",
    bg: "bg-emerald-50",
    border: "border-emerald-300",
    activeBg: "bg-emerald-600",
  },
  {
    value: "PACKED",
    label: "Packed",
    spots: "4 spots/day",
    desc: "See as much as possible",
    icon: Flame,
    color: "text-orange-600",
    bg: "bg-orange-50",
    border: "border-orange-300",
    activeBg: "bg-orange-600",
  },
]

interface TripDetailsFormProps {
  defaultValues?: Partial<TripDetailsInput>
  onNext: (data: TripDetailsInput) => void
}

export function TripDetailsForm({ defaultValues, onNext }: TripDetailsFormProps) {
  const [locating, setLocating] = useState(false)
  const [gpsLocation, setGpsLocation] = useState<string | null>(null)
  const [mapModalOpen, setMapModalOpen] = useState(false)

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
      groupSize: 1,
      budget: 1000,
      includeMeals: false,
      pace: "BALANCED",
      ...defaultValues,
    },
  })

  const budget = watch("budget") ?? 0
  const groupSize = watch("groupSize") ?? 1
  const numberOfDays = watch("numberOfDays") ?? 1
  const pace = watch("pace") ?? "BALANCED"

  function onSubmit(data: unknown) {
    onNext(data as TripDetailsInput)
  }

  function handleGPS() {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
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
        } catch {
          const loc = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`
          setGpsLocation(loc)
          setValue("startingLocation", loc, { shouldValidate: true })
        }
        setLocating(false)
      },
      () => setLocating(false),
      { timeout: 8000 }
    )
  }

  const budgetPerPersonPerDay =
    budget > 0 && groupSize > 0 && numberOfDays > 0
      ? Math.round(budget / groupSize / numberOfDays)
      : 0

  return (
    <form
      onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])}
      className="space-y-5"
      noValidate
    >
      {/* Section: When & Who */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100 bg-stone-50">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100">
            <CalendarDays className="h-4 w-4 text-emerald-600" />
          </div>
          <div>
            <p className="font-semibold text-stone-900">When &amp; Who</p>
            <p className="text-xs text-stone-500">Set your trip dates and group</p>
          </div>
        </div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-stone-700">
                Start Date <span className="text-red-500">*</span>
              </Label>
              <Controller
                name="startDate"
                control={control}
                render={({ field }) => (
                  <DatePicker
                    value={field.value}
                    onChange={(v) => field.onChange(v ?? "")}
                    placeholder="Pick start date"
                    minDate={new Date()}
                  />
                )}
              />
              {errors.startDate && (
                <p className="text-xs text-red-600">{errors.startDate.message as string}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="numberOfDays" className="text-sm font-semibold text-stone-700">
                Number of Days <span className="text-red-500">*</span>
              </Label>
              <Input
                id="numberOfDays"
                type="number"
                min="1"
                max="7"
                className="h-11 text-base"
                {...register("numberOfDays", { valueAsNumber: true })}
              />
              {errors.numberOfDays && (
                <p className="text-xs text-red-600">{errors.numberOfDays.message as string}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-stone-400" />
              Starting Location <span className="text-red-500">*</span>
            </Label>
            <div className="flex gap-2">
              {gpsLocation ? (
                <div className="flex-1 relative">
                  <Input
                    value={gpsLocation}
                    readOnly
                    className="h-11 text-base pr-8 bg-emerald-50 border-emerald-200 text-emerald-800"
                  />
                  <button
                    type="button"
                    onClick={() => { setGpsLocation(null); setValue("startingLocation", "", { shouldValidate: false }) }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  >
                    <span className="text-xs">✕</span>
                  </button>
                </div>
              ) : (
                <Controller
                  name="startingLocation"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value ?? ""}
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="h-11 text-base flex-1">
                        <SelectValue placeholder="Select your starting point" />
                      </SelectTrigger>
                      <SelectContent>
                        <div className="px-2 py-1.5 text-[10px] font-bold text-stone-400 uppercase tracking-wider">Naawan Barangays</div>
                        {NAAWAN_BARANGAYS.map((b: string) => (
                          <SelectItem key={b} value={b}>{b}</SelectItem>
                        ))}
                        <div className="px-2 py-1.5 text-[10px] font-bold text-stone-400 uppercase tracking-wider border-t border-stone-100 mt-1">Nearby Areas</div>
                        {NEARBY_LOCATIONS.map((l: string) => (
                          <SelectItem key={l} value={l}>{l}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              )}
              <button
                type="button"
                onClick={handleGPS}
                disabled={locating}
                title="Use my current location"
                className="flex items-center gap-1.5 px-3 h-11 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors text-sm font-semibold disabled:opacity-60 shrink-0"
              >
                {locating
                  ? <LocateFixed className="h-4 w-4 animate-spin" />
                  : <LocateFixed className="h-4 w-4" />
                }
              </button>
              <button
                type="button"
                onClick={() => setMapModalOpen(true)}
                title="Pin location on map"
                className="flex items-center gap-1.5 px-3 h-11 rounded-xl border border-stone-200 bg-stone-50 text-stone-600 hover:bg-stone-100 transition-colors text-sm font-semibold shrink-0"
              >
                <MapPin className="h-4 w-4" />
              </button>
            </div>
            <LocationPickerModal
              open={mapModalOpen}
              onClose={() => setMapModalOpen(false)}
              onConfirm={(label) => {
                setGpsLocation(label)
                setValue("startingLocation", label, { shouldValidate: true })
              }}
            />
            {errors.startingLocation && (
              <p className="text-xs text-red-600">{errors.startingLocation.message as string}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="groupSize" className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-stone-400" />
              Group Size <span className="text-red-500">*</span>
            </Label>
            <Input
              id="groupSize"
              type="number"
              min="1"
              max="200"
              className="h-11 text-base"
              {...register("groupSize", { valueAsNumber: true })}
            />
            {errors.groupSize && (
              <p className="text-xs text-red-600">{errors.groupSize.message as string}</p>
            )}
          </div>
        </div>
      </div>

      {/* Section: Budget */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100 bg-stone-50">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
            <Wallet className="h-4 w-4 text-amber-600" />
          </div>
          <div>
            <p className="font-semibold text-stone-900">Budget</p>
            <p className="text-xs text-stone-500">Total trip budget in Philippine Peso</p>
          </div>
        </div>
        <div className="p-6 space-y-4">
          <div className="space-y-2">
            <Label htmlFor="budget" className="text-sm font-semibold text-stone-700">
              Total Budget (₱) <span className="text-red-500">*</span>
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

          {budgetPerPersonPerDay > 0 && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3">
              <Info className="h-4 w-4 text-emerald-600 shrink-0" />
              <p className="text-sm text-emerald-700">
                <span className="font-semibold">₱{budgetPerPersonPerDay.toLocaleString()}</span> per person per day
              </p>
            </div>
          )}

          {/* Meals toggle */}
          <div className="flex items-center justify-between rounded-xl border border-stone-200 px-4 py-3.5 bg-stone-50">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white border border-stone-200 shadow-sm">
                <UtensilsCrossed className="h-4 w-4 text-stone-500" />
              </div>
              <div>
                <p className="text-sm font-semibold text-stone-900">Include Meal Estimate</p>
                <p className="text-xs text-stone-500">Adds ₱250 per person per day</p>
              </div>
            </div>
            <Controller
              name="includeMeals"
              control={control}
              render={({ field }) => (
                <Switch
                  checked={field.value ?? false}
                  onCheckedChange={field.onChange}
                />
              )}
            />
          </div>
        </div>
      </div>

      {/* Section: Preferences */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100 bg-stone-50">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100">
            <Zap className="h-4 w-4 text-sky-600" />
          </div>
          <div>
            <p className="font-semibold text-stone-900">Travel Preferences</p>
            <p className="text-xs text-stone-500">Transport and pace of your trip</p>
          </div>
        </div>
        <div className="p-6 space-y-5">
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
              <Bus className="h-3.5 w-3.5 text-stone-400" />
              Preferred Transport
            </Label>
            <Controller
              name="preferredTransport"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value ?? "none"}
                  onValueChange={(v) => field.onChange(v === "none" ? undefined : v)}
                >
                  <SelectTrigger className="h-11 text-base">
                    <SelectValue placeholder="No preference" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No preference</SelectItem>
                    {TRANSPORT_OPTIONS.map((opt: (typeof TRANSPORT_OPTIONS)[number]) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        <span className="font-medium">{opt.label}</span>
                        <span className="text-stone-400 ml-1.5 text-xs">— {opt.sub}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          {/* Pace selector */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-stone-700">Trip Pace</Label>
            <div className="grid grid-cols-3 gap-3">
              {PACE_OPTIONS.map((opt: (typeof PACE_OPTIONS)[number]) => {
                const Icon = opt.icon
                const active = pace === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setValue("pace", opt.value as TripDetailsInput["pace"])}
                    className={cn(
                      "relative rounded-2xl border-2 p-4 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500",
                      active
                        ? `${opt.border} ${opt.bg}`
                        : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50"
                    )}
                  >
                    <div className={cn(
                      "flex h-9 w-9 items-center justify-center rounded-xl mb-3",
                      active ? opt.bg : "bg-stone-100"
                    )}>
                      <Icon className={cn("h-5 w-5", active ? opt.color : "text-stone-400")} />
                    </div>
                    <p className={cn("font-bold text-sm", active ? opt.color : "text-stone-800")}>
                      {opt.label}
                    </p>
                    <p className={cn("text-xs font-medium mt-0.5", active ? opt.color : "text-stone-500")}>
                      {opt.spots}
                    </p>
                    <p className="text-[11px] text-stone-400 mt-0.5 leading-tight">{opt.desc}</p>
                    {active && (
                      <div className={cn("absolute top-2.5 right-2.5 h-2.5 w-2.5 rounded-full", opt.activeBg)} />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      <Button
        type="submit"
        className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-12 text-base font-semibold"
        size="lg"
      >
        Continue — Choose Theme
        <ChevronRight className="ml-2 h-5 w-5" />
      </Button>
    </form>
  )
}
