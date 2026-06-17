"use client"

import { useState, useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import {
  CalendarDays, MapPin, Users, Wallet,
  LocateFixed, ChevronRight, UtensilsCrossed, Car, CheckCircle2,
} from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { DatePicker } from "@/components/ui/date-picker"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { tripDetailsSchema, type TripDetailsInput } from "@/lib/validations/itinerary.schema"
import { LocationPickerModal } from "./location-picker-modal"
import { getAvailableDriversAction } from "@/app/(public)/itinerary/actions"

type DriverOption = {
  id: string
  name: string
  vehicleType: string
  vehiclePlate: string | null
  feePerDay: number
}

interface TripDetailsFormProps {
  defaultValues?: Partial<TripDetailsInput>
  onNext: (data: TripDetailsInput) => void
}

export function TripDetailsForm({ defaultValues, onNext }: TripDetailsFormProps) {
  const [locating, setLocating] = useState(false)
  const [gpsLocation, setGpsLocation] = useState<string | null>(null)
  const [mapModalOpen, setMapModalOpen] = useState(false)
  const [drivers, setDrivers] = useState<DriverOption[]>([])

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
      hasOwnVehicle: false,
      ...defaultValues,
    },
  })

  const hasOwnVehicle = watch("hasOwnVehicle") ?? false
  const selectedDriverId = watch("driverId")

  useEffect(() => {
    getAvailableDriversAction().then((res) => {
      if (res.success) setDrivers(res.data as DriverOption[])
    })
  }, [])

  const budget = watch("budget") ?? 0
  const groupSize = watch("groupSize") ?? 1
  const numberOfDays = watch("numberOfDays") ?? 1
  const includeMeals = watch("includeMeals") ?? false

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

  const minBudget = groupSize * numberOfDays * 500
  const maxBudget = groupSize * numberOfDays * 3000
  const budgetPercent = budget > 0 && maxBudget > 0
    ? Math.min(100, Math.round((budget / maxBudget) * 100))
    : 0
  const budgetLabel =
    budget <= 0
      ? null
      : budget < minBudget
      ? "Low Budget"
      : budget < maxBudget * 0.7
      ? "Healthy Budget"
      : budget < maxBudget
      ? "Comfortable Budget"
      : "Premium Budget"

  return (
    <form
      onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])}
      className="space-y-4"
      noValidate
    >
      {/* Section: Trip Schedule */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-l-4 border-blue-400 bg-blue-50">
            <CalendarDays className="h-4 w-4 text-blue-600" />
          </div>
          <p className="font-semibold text-stone-900">Trip Schedule</p>
        </div>
        <div className="p-6 space-y-5">
          {/* Start Date */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-stone-700">
              Travel Start Date <span className="text-red-500">*</span>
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
              <p className="text-xs text-red-600 flex items-center gap-1">
                <span>⚠</span> Please pick a start date before continuing.
              </p>
            )}
          </div>

          {/* Number of Days — slider */}
          <div className="space-y-2">
            <Label className="text-sm font-semibold text-stone-700">
              Number of Days <span className="text-red-500">*</span>
            </Label>
            <Controller
              name="numberOfDays"
              control={control}
              render={({ field }) => (
                <div className="space-y-3">
                  <input
                    type="range"
                    min={1}
                    max={7}
                    step={1}
                    value={field.value ?? 1}
                    onChange={(e) => field.onChange(Number(e.target.value))}
                    className="w-full h-2 rounded-full appearance-none bg-stone-200 accent-violet-600 cursor-pointer"
                    style={{
                      background: `linear-gradient(to right, #7c3aed ${((( field.value ?? 1) - 1) / 6) * 100}%, #e7e5e4 ${(((field.value ?? 1) - 1) / 6) * 100}%)`
                    }}
                  />
                  <div className="flex items-center justify-between text-xs text-stone-400">
                    <span>1 day</span>
                    <span className="text-sm font-bold text-violet-700 text-center">
                      {field.value ?? 1} {(field.value ?? 1) === 1 ? "day" : "days"}
                    </span>
                    <span>7 days</span>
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

      {/* Section: Starting Location */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-l-4 border-emerald-400 bg-emerald-50">
            <MapPin className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="font-semibold text-stone-900">Starting Location</p>
        </div>
        <div className="p-6 space-y-3">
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
            onConfirm={(label) => {
              setGpsLocation(label)
              setValue("startingLocation", label, { shouldValidate: true })
            }}
          />
          {errors.startingLocation && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <span>⚠</span> Please enter or pin your starting location.
            </p>
          )}
        </div>
      </div>

      {/* Section: Group & Budget */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-l-4 border-amber-400 bg-amber-50">
            <Wallet className="h-4 w-4 text-amber-600" />
          </div>
          <p className="font-semibold text-stone-900">Group &amp; Budget</p>
        </div>
        <div className="p-6 space-y-5">
          {/* Travelers */}
          <div className="space-y-2">
            <Label htmlFor="groupSize" className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-stone-400" />
              Number of Travelers <span className="text-red-500">*</span>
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

          {/* Budget */}
          <div className="space-y-2">
            <Label htmlFor="budget" className="text-sm font-semibold text-stone-700">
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
                <p className="text-sm font-semibold text-stone-800">Include Meals</p>
                <p className="text-xs text-stone-500">Add ₱250/person/day meal estimate</p>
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
          {includeMeals && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              Meal recommendations will be included in your itinerary results.
            </p>
          )}

          {/* Budget health indicator */}
          {budgetLabel && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-emerald-700">{budgetLabel}</span>
                <span className="text-xs text-emerald-600">{budgetPercent}%</span>
              </div>
              <div className="h-2 rounded-full bg-emerald-100 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${budgetPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs text-emerald-600">
                <span>₱{(minBudget / 1000).toFixed(0)}k – ₱{(maxBudget / 1000).toFixed(0)}k range</span>
                <span>For {groupSize} {groupSize === 1 ? "person" : "people"} × {numberOfDays} {numberOfDays === 1 ? "day" : "days"}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Section: Transport / Vehicle */}
      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden shadow-sm">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-stone-100">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border-l-4 border-violet-400 bg-violet-50">
            <Car className="h-4 w-4 text-violet-600" />
          </div>
          <p className="font-semibold text-stone-900">Vehicle & Transport</p>
        </div>
        <div className="p-6 space-y-4">
          <p className="text-sm text-stone-600 font-medium">Do you have your own vehicle?</p>
          <div className="grid grid-cols-2 gap-3">
            {/* Yes card */}
            <button
              type="button"
              onClick={() => { setValue("hasOwnVehicle", true); setValue("driverId", undefined) }}
              className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-5 transition-all cursor-pointer ${
                hasOwnVehicle
                  ? "border-emerald-500 bg-emerald-50 text-emerald-700"
                  : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300"
              }`}
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${hasOwnVehicle ? "bg-emerald-100" : "bg-stone-100"}`}>
                <Car className="h-5 w-5" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold">Yes, I have one</p>
                <p className="text-xs opacity-70 mt-0.5">Skip driver selection</p>
              </div>
              {hasOwnVehicle && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
            </button>

            {/* No card */}
            <button
              type="button"
              onClick={() => setValue("hasOwnVehicle", false)}
              className={`flex flex-col items-center justify-center gap-2 rounded-2xl border-2 p-5 transition-all cursor-pointer ${
                !hasOwnVehicle
                  ? "border-violet-500 bg-violet-50 text-violet-700"
                  : "border-stone-200 bg-stone-50 text-stone-600 hover:border-stone-300"
              }`}
            >
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${!hasOwnVehicle ? "bg-violet-100" : "bg-stone-100"}`}>
                <Users className="h-5 w-5" />
              </div>
              <div className="text-center">
                <p className="text-sm font-semibold">No, I need a driver</p>
                <p className="text-xs opacity-70 mt-0.5">Choose from available drivers</p>
              </div>
              {!hasOwnVehicle && <CheckCircle2 className="h-4 w-4 text-violet-600" />}
            </button>
          </div>

          {/* Driver selection when no own vehicle */}
          {!hasOwnVehicle && (
            <div className="space-y-2 pt-1">
              <p className="text-sm font-semibold text-stone-700">Select a Driver</p>
              {drivers.length === 0 ? (
                <p className="text-xs text-stone-400 bg-stone-50 border border-stone-200 rounded-xl px-4 py-3">
                  No available drivers at the moment. You may proceed without selecting one.
                </p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {drivers.map((driver) => (
                    <button
                      key={driver.id}
                      type="button"
                      onClick={() =>
                        setValue(
                          "driverId",
                          selectedDriverId === driver.id ? undefined : driver.id
                        )
                      }
                      className={`w-full flex items-center justify-between rounded-xl border-2 px-4 py-3 transition-all text-left ${
                        selectedDriverId === driver.id
                          ? "border-violet-500 bg-violet-50"
                          : "border-stone-200 bg-white hover:border-stone-300"
                      }`}
                    >
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{driver.name}</p>
                        <p className="text-xs text-stone-500">
                          {driver.vehicleType}
                          {driver.vehiclePlate ? ` · ${driver.vehiclePlate}` : ""}
                        </p>
                      </div>
                      <div className="text-right shrink-0 ml-3">
                        <p className="text-sm font-bold text-violet-700">
                          ₱{driver.feePerDay.toLocaleString()}
                        </p>
                        <p className="text-xs text-stone-400">per day</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              {selectedDriverId && (
                <p className="text-xs text-violet-700 bg-violet-50 border border-violet-200 rounded-lg px-3 py-2">
                  Driver fee will be added to your total estimated cost.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom buttons */}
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
        >
          Next: Choose Theme
          <ChevronRight className="ml-2 h-5 w-5" />
        </Button>
      </div>
    </form>
  )
}
