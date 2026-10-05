"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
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
import { visitorLogSchema } from "@/lib/validations/visitor-log.schema"
import { createManualLogAction } from "@/app/manager/visitors/actions"

interface ManualVisitorLogDialogProps {
  spotId: string
}

export function ManualVisitorLogDialog({ spotId }: ManualVisitorLogDialogProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [isPending, startTransition] = useTransition()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(visitorLogSchema),
    defaultValues: { groupSize: 1, maleCount: 0, femaleCount: 0 },
  })

  function onSubmit(data: unknown) {
    setServerError(null)
    startTransition(async () => {
      const result = await createManualLogAction(spotId, data)
      if (!result.success) { setServerError(result.error); return }
      setOpen(false)
      reset()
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
                <Label>Province</Label>
                <Input placeholder="Misamis Oriental" {...register("province")} />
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
