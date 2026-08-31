"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm, Controller } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  driverSchema,
  type DriverInput,
  DRIVER_AVAILABILITY_LABELS,
} from "@/lib/validations/driver.schema"
import { createDriverAction, updateDriverAction } from "@/app/admin/(protected)/drivers/actions"

interface DriverFormProps {
  mode: "create" | "edit"
  driverId?: string
  defaultValues?: Partial<DriverInput>
}

export function DriverForm({ mode, driverId, defaultValues }: DriverFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<DriverInput>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(driverSchema) as any,
    defaultValues: {
      availability: "AVAILABLE",
      feePerDay: 0,
      ...defaultValues,
    },
  })

  function onSubmit(data: DriverInput) {
    setSuccessMsg(null)
    setErrorMsg(null)
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createDriverAction(data)
          : await updateDriverAction(driverId!, data)

      if (!result.success) {
        setErrorMsg(result.error)
        return
      }
      setSuccessMsg(mode === "create" ? "Driver added!" : "Changes saved.")
      if (mode === "create") {
        setTimeout(() => router.push("/admin/drivers"), 1200)
      }
    })
  }

  const err = (field: keyof DriverInput) => errors[field]?.message as string | undefined

  return (
    <form
      onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])}
      className="space-y-6"
      noValidate
    >
      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}
      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {errorMsg}
        </div>
      )}

      {/* Basic Information */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Driver Information</h2>
        <Separator />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Full Name <span className="text-red-500">*</span></Label>
            <Input id="name" placeholder="e.g. Juan dela Cruz" {...register("name")} />
            {err("name") && <p className="text-xs text-red-600">{err("name")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="phone">Phone Number</Label>
            <Input id="phone" placeholder="+63 9XX XXX XXXX" {...register("phone")} />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="vehicleType">Vehicle Type <span className="text-red-500">*</span></Label>
            <Input id="vehicleType" placeholder="e.g. Van, Multicab, Motorcycle" {...register("vehicleType")} />
            {err("vehicleType") && <p className="text-xs text-red-600">{err("vehicleType")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="vehiclePlate">Plate Number</Label>
            <Input id="vehiclePlate" placeholder="e.g. ABC 1234" {...register("vehiclePlate")} />
          </div>
        </div>
      </div>

      {/* Rate & Status */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Rate & Status</h2>
        <Separator />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="feePerDay">Fee Per Day (₱) <span className="text-red-500">*</span></Label>
            <Input
              id="feePerDay"
              type="number"
              min="0"
              step="50"
              placeholder="1500"
              {...register("feePerDay", { valueAsNumber: true })}
            />
            {err("feePerDay") && <p className="text-xs text-red-600">{err("feePerDay")}</p>}
          </div>

          <div className="space-y-1.5">
            <Label>Availability <span className="text-red-500">*</span></Label>
            <Controller
              name="availability"
              control={control}
              render={({ field }) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(DRIVER_AVAILABILITY_LABELS).map(([value, label]) => (
                      <SelectItem key={value} value={value}>
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>
      </div>

      {/* Notes */}
      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Additional Notes</h2>
        <Separator />
        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            rows={3}
            placeholder="Any additional info about this driver…"
            {...register("notes")}
          />
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => router.push("/admin/drivers")}
          disabled={isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={isPending}
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white min-w-[140px]"
        >
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : mode === "create" ? (
            "Add Driver"
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  )
}
