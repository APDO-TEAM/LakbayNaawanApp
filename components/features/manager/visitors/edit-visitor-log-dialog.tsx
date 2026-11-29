"use client"

import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { SearchableSelect } from "@/components/shared/searchable-select"
import { PH_PROVINCES } from "@/lib/constants/provinces"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { z } from "zod"
import { Pencil, Loader2, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { editVisitorLogAction } from "@/app/manager/(protected)/visitors/actions"
import { toast } from "@/components/shared/toast"

const schema = z
  .object({
    visitorName: z.string().min(2, "Name required").max(120),
    groupSize: z.number().int().min(1, "Min 1").max(500),
    maleCount: z.number().int().min(0).max(500),
    femaleCount: z.number().int().min(0).max(500),
    residence: z.string().max(120).optional(),
    province: z.string().max(100).optional(),
    visitPurpose: z.string().max(200).optional(),
    notes: z.string().max(500).optional(),
  })
  .refine((d) => d.maleCount + d.femaleCount <= d.groupSize, {
    message: "Male + female cannot exceed group size",
    path: ["femaleCount"],
  })

type FormData = z.infer<typeof schema>

interface EditVisitorLogDialogProps {
  logId: string
  defaultValues: Partial<FormData>
}

export function EditVisitorLogDialog({ logId, defaultValues }: EditVisitorLogDialogProps) {
  const [open, setOpen] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const { register, handleSubmit, watch, setValue, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: {
      maleCount: 0,
      femaleCount: 0,
      ...defaultValues,
    },
  })

  function onSubmit(data: FormData) {
    setServerError(null)
    startTransition(async () => {
      const result = await editVisitorLogAction(logId, data)
      if (!result.success) { toast.error(result.error);
        setServerError(result.error)
        return
      }
      toast.success("Changes saved successfully.")
      setOpen(false)
    })
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-stone-500 hover:text-stone-700 rounded-lg">
          <Pencil className="h-3 w-3 mr-1" />
          Edit
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Visitor Log</DialogTitle>
        </DialogHeader>

        {serverError && (
          <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="visitorName">Group Leader Name</Label>
            <Input id="visitorName" {...register("visitorName")} />
            {errors.visitorName && <p className="text-xs text-red-600">{errors.visitorName.message}</p>}
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="groupSize">Group Size</Label>
              <Input id="groupSize" type="number" min="1" {...register("groupSize", { valueAsNumber: true })} />
              {errors.groupSize && <p className="text-xs text-red-600">{errors.groupSize.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maleCount">Male</Label>
              <Input id="maleCount" type="number" min="0" {...register("maleCount", { valueAsNumber: true })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="femaleCount">Female</Label>
              <Input id="femaleCount" type="number" min="0" {...register("femaleCount", { valueAsNumber: true })} />
              {errors.femaleCount && <p className="text-xs text-red-600">{errors.femaleCount.message}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="residence">Origin City</Label>
              <Input id="residence" placeholder="e.g. Cagayan de Oro" {...register("residence")} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="province">Province</Label>
              <SearchableSelect id="province" label="Province" options={PH_PROVINCES} value={watch("province") ?? ""}
                onChange={(v) => setValue("province", v, { shouldValidate: true, shouldDirty: true })} placeholder="Select province" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="visitPurpose">Visit Purpose</Label>
            <Input id="visitPurpose" placeholder="e.g. Leisure / Tourism" {...register("visitPurpose")} />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="notes">Notes</Label>
            <Textarea id="notes" rows={2} placeholder="Optional notes…" {...register("notes")} className="resize-none" />
          </div>

          <div className="flex gap-2 pt-1">
            <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={() => setOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button type="submit" className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" disabled={isPending}>
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
