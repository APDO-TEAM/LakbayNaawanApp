"use client"

import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { CalendarDays, MapPin, Users, Wallet, Bus, UtensilsCrossed, Zap, Info } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { tripDetailsSchema, type TripDetailsInput } from "@/lib/validations/itinerary.schema"

const TRANSPORT_OPTIONS = [
  { value: "HABAL_HABAL", label: "Habal-habal (Motorcycle)" },
  { value: "TRICYCLE", label: "Tricycle" },
  { value: "BAJAJ", label: "Bajaj" },
  { value: "VAN", label: "Van / Car" },
  { value: "WALKING", label: "Walking / On foot" },
]

const PACE_OPTIONS = [
  { value: "RELAXED", label: "Relaxed (2 spots/day)", desc: "Easy pace, more free time" },
  { value: "BALANCED", label: "Balanced (3 spots/day)", desc: "Comfortable mix of sights" },
  { value: "PACKED", label: "Packed (4 spots/day)", desc: "See as much as possible" },
]

interface TripDetailsFormProps {
  defaultValues?: Partial<TripDetailsInput>
  onNext: (data: TripDetailsInput) => void
}

export function TripDetailsForm({ defaultValues, onNext }: TripDetailsFormProps) {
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

  const budgetPerPersonPerDay =
    budget > 0 && groupSize > 0 && numberOfDays > 0
      ? Math.round(budget / groupSize / numberOfDays)
      : 0

  return (
    <form
      onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])}
      className="space-y-6"
      noValidate
    >
      {/* Basic Info */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Trip Details</h2>
        <Separator />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="startDate" className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-stone-400" />
              Start Date *
            </Label>
            <Input
              id="startDate"
              type="date"
              {...register("startDate")}
              min={new Date().toISOString().split("T")[0]}
            />
            {errors.startDate && (
              <p className="text-xs text-red-600">{errors.startDate.message as string}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="numberOfDays" className="flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5 text-stone-400" />
              Number of Days *
            </Label>
            <Input
              id="numberOfDays"
              type="number"
              min="1"
              max="7"
              {...register("numberOfDays", { valueAsNumber: true })}
            />
            {errors.numberOfDays && (
              <p className="text-xs text-red-600">{errors.numberOfDays.message as string}</p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="startingLocation" className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-stone-400" />
            Starting Location *
          </Label>
          <Input
            id="startingLocation"
            placeholder="e.g. Cagayan de Oro City, CDO Port, Naawan Poblacion"
            {...register("startingLocation")}
          />
          {errors.startingLocation && (
            <p className="text-xs text-red-600">{errors.startingLocation.message as string}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="groupSize" className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-stone-400" />
            Group Size *
          </Label>
          <Input
            id="groupSize"
            type="number"
            min="1"
            max="200"
            {...register("groupSize", { valueAsNumber: true })}
          />
          {errors.groupSize && (
            <p className="text-xs text-red-600">{errors.groupSize.message as string}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="budget" className="flex items-center gap-1.5">
            <Wallet className="h-3.5 w-3.5 text-stone-400" />
            Total Budget (₱) *
          </Label>
          <Input
            id="budget"
            type="number"
            min="1"
            step="100"
            placeholder="e.g. 5000"
            {...register("budget", { valueAsNumber: true })}
          />
          {errors.budget && (
            <p className="text-xs text-red-600">{errors.budget.message as string}</p>
          )}
          {budgetPerPersonPerDay > 0 && (
            <p className="text-xs text-stone-500 flex items-center gap-1">
              <Info className="h-3 w-3" />
              ≈ ₱{budgetPerPersonPerDay.toLocaleString()} per person per day
            </p>
          )}
        </div>
      </div>

      {/* Travel Preferences */}
      <div className="bg-white rounded-2xl border border-stone-200 p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Travel Preferences</h2>
        <Separator />

        <div className="space-y-1.5">
          <Label className="flex items-center gap-1.5">
            <Bus className="h-3.5 w-3.5 text-stone-400" />
            Preferred Transport
          </Label>
          <Controller
            name="preferredTransport"
            control={control}
            render={({ field }) => (
              <Select
                value={field.value ?? "none"}
                onValueChange={(v) =>
                  field.onChange(v === "none" ? undefined : v)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="No preference" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No preference</SelectItem>
                  {TRANSPORT_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        {/* Pace selector */}
        <div className="space-y-2">
          <Label className="flex items-center gap-1.5">
            <Zap className="h-3.5 w-3.5 text-stone-400" />
            Trip Pace
          </Label>
          <div className="grid grid-cols-3 gap-2">
            {PACE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setValue("pace", opt.value as TripDetailsInput["pace"])}
                className={`rounded-xl border p-3 text-left transition-all text-sm ${
                  pace === opt.value
                    ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                    : "border-stone-200 bg-white text-stone-700 hover:border-stone-300"
                }`}
              >
                <p className="font-medium text-xs">{opt.label}</p>
                <p className="text-[11px] text-stone-500 mt-0.5 leading-tight">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Meals toggle */}
        <div className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white border border-stone-200">
              <UtensilsCrossed className="h-4 w-4 text-stone-500" />
            </div>
            <div>
              <p className="text-sm font-medium text-stone-900">Include Meal Estimate</p>
              <p className="text-xs text-stone-500">Adds ₱250/person/day meal estimate</p>
            </div>
          </div>
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-stone-300 text-emerald-600 cursor-pointer"
            {...register("includeMeals")}
          />
        </div>
      </div>

      <Button
        type="submit"
        className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-11"
        size="lg"
      >
        Continue — Choose Theme
      </Button>
    </form>
  )
}
