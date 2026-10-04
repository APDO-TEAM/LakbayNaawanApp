"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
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
import { activityListingSchema, type ActivityListingInput } from "@/lib/validations/activity.schema"
import { slugify } from "@/lib/utils/format"
import { createActivityListingAction, updateActivityListingAction } from "@/app/admin/(protected)/activities/actions"

interface ActivityListingFormProps {
  mode: "create" | "edit"
  activityId?: string
  defaultValues?: Partial<ActivityListingInput>
  spots: { id: string; name: string }[]
}

export function ActivityListingForm({ mode, activityId, defaultValues, spots }: ActivityListingFormProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(mode === "create" ? activityListingSchema : activityListingSchema.partial()) as any,
    defaultValues: {
      isActive: true,
      ...defaultValues,
    },
  })

  const nameValue = watch("name")

  function handleNameBlur() {
    if (!defaultValues?.slug) {
      setValue("slug", slugify(nameValue ?? ""))
    }
  }

  function onSubmit(data: ActivityListingInput) {
    setSuccessMsg(null)
    setErrorMsg(null)
    startTransition(async () => {
      const result =
        mode === "create"
          ? await createActivityListingAction(data)
          : await updateActivityListingAction(activityId!, data)

      if (!result.success) {
        setErrorMsg(result.error)
        return
      }

      setSuccessMsg(mode === "create" ? "Activity created!" : "Changes saved.")
      if (mode === "create") {
        setTimeout(() => router.push("/admin/activities"), 1200)
      }
    })
  }

  const err = (field: keyof ActivityListingInput) => errors[field]?.message as string | undefined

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

      <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
        <h2 className="font-semibold text-stone-900">Basic Information</h2>
        <Separator />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="name">Name <span className="text-red-500">*</span></Label>
            <Input id="name" placeholder="e.g. Island Hopping Tour" {...register("name", { onBlur: handleNameBlur })} />
            {err("name") && <p className="text-xs text-red-600">{err("name")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slug">Slug <span className="text-red-500">*</span></Label>
            <Input id="slug" placeholder="island-hopping-tour" {...register("slug")} />
            {err("slug") && <p className="text-xs text-red-600">{err("slug")}</p>}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="description">Description</Label>
          <Textarea id="description" rows={4} placeholder="Describe this activity…" {...register("description")} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="price">Price (₱, optional)</Label>
            <Input
              id="price"
              type="number"
              min={0}
              placeholder="e.g. 500"
              {...register("price", { setValueAs: (v) => (v === "" ? undefined : Number(v)) })}
            />
            {err("price") && <p className="text-xs text-red-600">{err("price")}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="scheduleInfo">Schedule</Label>
            <Input id="scheduleInfo" placeholder="e.g. Daily, 7AM & 1PM departures" {...register("scheduleInfo")} />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label>Associated Destination (optional)</Label>
          <Select
            defaultValue={defaultValues?.associatedSpotId ?? "none"}
            onValueChange={(v) => setValue("associatedSpotId", v === "none" ? null : v)}
          >
            <SelectTrigger>
              <SelectValue placeholder="No destination linked" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No destination linked</SelectItem>
              {spots.map((s) => (
                <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-3 p-4 rounded-xl bg-stone-50 border border-stone-200">
          <input
            id="isActive"
            type="checkbox"
            className="h-4 w-4 rounded border-stone-300 text-emerald-600"
            {...register("isActive")}
          />
          <div>
            <label htmlFor="isActive" className="text-sm font-medium text-stone-900 cursor-pointer">
              Active
            </label>
            <p className="text-xs text-stone-500">
              Inactive activities are hidden from the public browse page and itinerary suggestions.
            </p>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 pt-2">
        <Button
          type="button"
          variant="outline"
          className="rounded-xl"
          onClick={() => router.push("/admin/activities")}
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
            "Create Activity"
          ) : (
            "Save Changes"
          )}
        </Button>
      </div>
    </form>
  )
}
