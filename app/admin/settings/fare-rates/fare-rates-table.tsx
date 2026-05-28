"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Plus, Pencil, Loader2, Bus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Textarea } from "@/components/ui/textarea"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { formatCurrency } from "@/lib/utils/format"
import { transportFareSchema, type TransportFareInput } from "@/lib/validations/fare-rate.schema"
import { createFareAction, updateFareAction } from "./actions"
type TransportType = "HABAL_HABAL" | "TRICYCLE" | "BAJAJ" | "VAN" | "WALKING"

const TRANSPORT_LABELS: Record<TransportType, string> = {
  HABAL_HABAL: "Habal-habal",
  TRICYCLE: "Tricycle",
  BAJAJ: "Bajaj",
  VAN: "Van",
  WALKING: "Walking",
}

interface Fare {
  id: string
  originName: string
  destinationName: string
  transportType: TransportType
  baseFare: number
  durationMinutes: number | null
  isActive: boolean
}

export function FareRatesTable({ fares }: { fares: Fare[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editFare, setEditFare] = useState<Fare | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)

  const { register, handleSubmit, setValue, reset, formState: { errors } } = useForm({
    resolver: zodResolver(transportFareSchema),
    defaultValues: { farePerPerson: 0, isActive: true },
  })

  function openCreate() {
    setEditFare(null)
    reset({ farePerPerson: 0, isActive: true })
    setServerError(null)
    setDialogOpen(true)
  }

  function openEdit(fare: Fare) {
    setEditFare(fare)
    reset({ ...fare, durationMinutes: fare.durationMinutes ?? undefined })
    setServerError(null)
    setDialogOpen(true)
  }

  function onSubmit(data: TransportFareInput) {
    setServerError(null)
    startTransition(async () => {
      const result = editFare
        ? await updateFareAction(editFare.id, data)
        : await createFareAction(data)
      if (!result.success) { setServerError(result.error ?? "Error"); return }
      setDialogOpen(false)
      router.refresh()
    })
  }

  return (
    <div>
      <div className="flex justify-end mb-4">
        <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add Fare
        </Button>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
        {fares.length === 0 ? (
          <EmptyState icon={Bus} title="No fare rates" description="Add transport fare information for tourists." className="py-10" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Route</TableHead>
                <TableHead className="hidden sm:table-cell">Transport</TableHead>
                <TableHead>Base Fare</TableHead>
                <TableHead className="hidden md:table-cell">Duration</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {fares.map((f: Fare) => (
                <TableRow key={f.id} className="hover:bg-stone-50">
                  <TableCell>
                    <p className="text-sm font-medium text-stone-900">{f.originName}</p>
                    <p className="text-xs text-stone-500">→ {f.destinationName}</p>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant="outline" className="text-xs rounded-full">
                      {TRANSPORT_LABELS[f.transportType]}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm font-medium text-stone-900">
                    {formatCurrency(f.baseFare)}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-500">
                    {f.durationMinutes ? `~${f.durationMinutes} min` : "—"}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(f)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editFare ? "Edit" : "Add"} Fare Rate</DialogTitle>
          </DialogHeader>
          {serverError && <p className="text-sm text-red-600">{serverError}</p>}
          <form onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])} className="space-y-3" noValidate>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Origin</Label>
                <Input placeholder="Naawan Town" {...register("originName")} />
                {errors.originName && <p className="text-xs text-red-600">{errors.originName.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Destination</Label>
                <Input placeholder="White Beach" {...register("destinationName")} />
                {errors.destinationName && <p className="text-xs text-red-600">{errors.destinationName.message}</p>}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Transport Type</Label>
              <Select defaultValue={editFare?.transportType} onValueChange={(v) => setValue("transportType", v as TransportType)}>
                <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                <SelectContent>
                  {Object.entries(TRANSPORT_LABELS).map(([k, v]: [string, string]) => (
                    <SelectItem key={k} value={k}>{v}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Base Fare (₱)</Label>
                <Input type="number" min="0" step="any" {...register("baseFare", { valueAsNumber: true })} />
                {errors.baseFare && <p className="text-xs text-red-600">{errors.baseFare.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Duration (min)</Label>
                <Input type="number" min="0" step="1" {...register("durationMinutes", { valueAsNumber: true })} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Notes</Label>
              <Textarea rows={2} placeholder="Additional info…" {...register("notes")} />
            </div>

            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={() => setDialogOpen(false)} disabled={isPending}>Cancel</Button>
              <Button type="submit" disabled={isPending} className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
