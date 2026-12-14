"use client"

import { useState, useTransition } from "react"
import { newSubmissionKey } from "@/lib/utils/submission-key"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { SearchableSelect } from "@/components/shared/searchable-select"
import { PH_PROVINCES } from "@/lib/constants/provinces"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Plus, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { visitorLogSchema, VISIT_TYPE_CHOICES, type VisitType } from "@/lib/validations/visitor-log.schema"
import { createManualLogAction } from "@/app/manager/(protected)/visitors/actions"
import { toast } from "@/components/shared/toast"

interface ManualVisitorLogDialogProps {
  /** The manager's places; each lists the visit types it offers (Revision Report v3 §10.4). */
  places: { key: string; name: string; visitTypes: VisitType[] }[]
}

export function ManualVisitorLogDialog({ places }: ManualVisitorLogDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [placeKey, setPlaceKey] = useState(places[0]?.key ?? "")
  const place = places.find((p) => p.key === placeKey)
  const [visitType, setVisitType] = useState<VisitType | null>(null)
  // Same logic as the QR: one type → used directly, both → must choose
  const chosenType = place && place.visitTypes.length === 1 ? place.visitTypes[0] : visitType
  const [isPending, startTransition] = useTransition()
  const [serverError, setServerError] = useState<string | null>(null)
  // Same key when Submit is pressed again, so it's saved once (#155)
  const [submission, setSubmission] = useState(newSubmissionKey)

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(visitorLogSchema),
    defaultValues: { groupSize: 1, maleCount: 0, femaleCount: 0 },
  })

  function onSubmit(data: unknown) {
    setServerError(null)
    startTransition(async () => {
      if (!chosenType) { setServerError("Choose Tourist Spot Visit, Accommodation Stay, or Both."); return }
      const result = await createManualLogAction(placeKey, { ...(data as object), visitType: chosenType }, submission)
      if (!result.success) { toast.error(result.error); setServerError(result.error); return }
      toast.success("Added successfully.")
      setSubmission(newSubmissionKey())
      setOpen(false)
      reset()
      setVisitType(null)
      router.refresh()
    })
  }

  return (
    <>
      <Button
        className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
        size="sm"
        onClick={() => setOpen(true)}
      >
        <Plus className="mr-1.5 h-4 w-4" />
        Manual Log
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Manual Visitor Log</DialogTitle>
          </DialogHeader>

          {serverError && (
            <p className="text-sm text-red-600">{serverError}</p>
          )}

          <form
            onSubmit={handleSubmit(onSubmit as Parameters<typeof handleSubmit>[0])}
            className="space-y-3"
            noValidate
          >
            {places.length > 1 && (
              <div className="space-y-1.5">
                <Label htmlFor="manualPlace">Establishment *</Label>
                <select id="manualPlace" value={placeKey} onChange={(e) => { setPlaceKey(e.target.value); setVisitType(null) }}
                  className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm">
                  {places.map((p) => <option key={p.key} value={p.key}>{p.name}</option>)}
                </select>
              </div>
            )}
            {place && place.visitTypes.length > 1 && (
              <div className="space-y-1.5">
                <p className="text-sm font-medium">Visit Type *</p>
                <div role="radiogroup" aria-label="Visit type" className="grid grid-cols-3 gap-2">
                  {place.visitTypes.map((t) => (
                    <button key={t} type="button" role="radio" aria-checked={visitType === t} onClick={() => setVisitType(t)}
                      className={cn("rounded-xl border px-2 py-2 text-xs font-semibold transition-colors",
                        visitType === t ? "border-emerald-600 bg-emerald-600 text-white" : "border-stone-200 bg-white text-stone-700 hover:border-emerald-300")}>
                      {VISIT_TYPE_CHOICES[t].title}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>Group Leader Name *</Label>
              <Input placeholder="Juan dela Cruz" {...register("visitorName")} />
              {errors.visitorName && (
                <p className="text-xs text-red-600">{errors.visitorName.message as string}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Group Size *</Label>
                <Input
                  type="number"
                  min="1"
                  {...register("groupSize", { valueAsNumber: true })}
                />
                {errors.groupSize && (
                  <p className="text-xs text-red-600">{errors.groupSize.message as string}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label>Male</Label>
                <Input
                  type="number"
                  min="0"
                  {...register("maleCount", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Female</Label>
                <Input
                  type="number"
                  min="0"
                  {...register("femaleCount", { valueAsNumber: true })}
                />
                {errors.femaleCount && (
                  <p className="text-xs text-red-600">{errors.femaleCount.message as string}</p>
                )}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Residence/Origin *</Label>
              <Input placeholder="Cagayan de Oro City" {...register("residence")} />
              {errors.residence && (
                <p className="text-xs text-red-600">{errors.residence.message as string}</p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="m-province">Province</Label>
                <SearchableSelect id="m-province" label="Province" options={PH_PROVINCES} value={watch("province") ?? ""}
                  onChange={(v) => setValue("province", v, { shouldValidate: true })} placeholder="Select province" invalid={!!errors.province} />
                {errors.province && <p className="text-xs text-red-600">{errors.province.message as string}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Country</Label>
                <Input placeholder="Philippines" {...register("country")} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Visit Purpose</Label>
              <Input placeholder="Leisure, School Trip, Research…" {...register("visitPurpose")} />
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} placeholder="Optional notes…" {...register("notes")} />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                className="flex-1 rounded-xl"
                onClick={() => setOpen(false)}
                disabled={isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isPending}
                className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  "Submit Log"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
