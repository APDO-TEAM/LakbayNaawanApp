"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Plus, Route, Trash2, GripVertical, Loader2, ChevronDown, ChevronUp } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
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
import { EmptyState } from "@/components/shared/empty-state"
import { slugify } from "@/lib/utils/format"
import { tourismCircuitSchema, type TourismCircuitInput } from "@/lib/validations/tourism-circuit.schema"
import {
  createCircuitAction,
  updateCircuitAction,
  saveCircuitStopsAction,
} from "./actions"

interface SpotOption {
  id: string
  name: string
  address: string
  category: { name: string; color: string } | null
}

interface CircuitStop {
  id: string
  spotId: string
  sequence: number
  notes: string | null
  spot: { id: string; name: string; address: string; category: { name: string; color: string } | null }
}

interface Circuit {
  id: string
  name: string
  slug: string
  description: string | null
  color: string
  isPublished: boolean
  stops: CircuitStop[]
  _count: { stops: number }
}

interface PendingStop {
  spotId: string
  sequence: number
  notes?: string
}

interface CircuitEditorProps {
  circuits: Circuit[]
  publishedSpots: SpotOption[]
}

export function CircuitEditor({ circuits, publishedSpots }: CircuitEditorProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [createOpen, setCreateOpen] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [editStopsCircuitId, setEditStopsCircuitId] = useState<string | null>(null)
  const [pendingStops, setPendingStops] = useState<{ spotId: string; sequence: number; notes?: string }[]>([])
  const [serverError, setServerError] = useState<string | null>(null)
  const [addSpotId, setAddSpotId] = useState<string>("")

  const { register, handleSubmit, setValue, reset, watch, formState: { errors } } = useForm({
    resolver: zodResolver(tourismCircuitSchema),
    defaultValues: { color: "#10b981", isPublished: false },
  })

  function onNameBlur() {
    setValue("slug", slugify(watch("name") ?? ""))
  }

  function onCreateSubmit(data: TourismCircuitInput) {
    setServerError(null)
    startTransition(async () => {
      const result = await createCircuitAction(data)
      if (!result.success) { setServerError(result.error ?? "Error"); return }
      setCreateOpen(false)
      reset()
      router.refresh()
    })
  }

  function togglePublish(circuit: Circuit) {
    startTransition(async () => {
      await updateCircuitAction(circuit.id, { isPublished: !circuit.isPublished })
      router.refresh()
    })
  }

  function startEditStops(circuit: Circuit) {
    setEditStopsCircuitId(circuit.id)
    setPendingStops(circuit.stops.map((s: CircuitStop) => ({ spotId: s.spotId, sequence: s.sequence, notes: s.notes ?? undefined })))
  }

  function addStop() {
    if (!addSpotId) return
    const next = pendingStops.length + 1
    setPendingStops([...pendingStops, { spotId: addSpotId, sequence: next }])
    setAddSpotId("")
  }

  function removeStop(idx: number) {
    const updated = pendingStops.filter((_: PendingStop, i: number) => i !== idx).map((s: PendingStop, i: number) => ({ ...s, sequence: i + 1 }))
    setPendingStops(updated)
  }

  function moveStop(idx: number, dir: "up" | "down") {
    const newStops = [...pendingStops]
    const targetIdx = dir === "up" ? idx - 1 : idx + 1
    if (targetIdx < 0 || targetIdx >= newStops.length) return
    ;[newStops[idx], newStops[targetIdx]] = [newStops[targetIdx], newStops[idx]]
    setPendingStops(newStops.map((s: PendingStop, i: number) => ({ ...s, sequence: i + 1 })))
  }

  function saveStops() {
    if (!editStopsCircuitId) return
    startTransition(async () => {
      const result = await saveCircuitStopsAction(editStopsCircuitId, pendingStops)
      if (!result.success) { setServerError(result.error ?? "Error"); return }
      setEditStopsCircuitId(null)
      router.refresh()
    })
  }

  const spotMap = new Map(publishedSpots.map((s: SpotOption) => [s.id, s]))

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          New Circuit
        </Button>
      </div>

      {circuits.length === 0 ? (
        <EmptyState
          icon={Route}
          title="No tourism circuits yet"
          description="Create your first circuit to group tourist spots into themed routes."
          actionLabel="Create Circuit"
          onAction={() => setCreateOpen(true)}
        />
      ) : (
        <div className="space-y-3">
          {circuits.map((circuit: Circuit) => (
            <div key={circuit.id} className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
              <div
                className="flex items-center gap-4 px-5 py-4 cursor-pointer hover:bg-stone-50 transition-colors"
                onClick={() => setExpandedId(expandedId === circuit.id ? null : circuit.id)}
              >
                <div
                  className="h-3 w-3 rounded-full shrink-0"
                  style={{ backgroundColor: circuit.color }}
                />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-stone-900">{circuit.name}</p>
                  {circuit.description && (
                    <p className="text-xs text-stone-500 truncate mt-0.5">{circuit.description}</p>
                  )}
                </div>
                <Badge variant="outline" className={`text-xs rounded-full ${circuit.isPublished ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}>
                  {circuit.isPublished ? "Published" : "Draft"} · {circuit._count.stops} stops
                </Badge>
                {expandedId === circuit.id ? <ChevronUp className="h-4 w-4 text-stone-400" /> : <ChevronDown className="h-4 w-4 text-stone-400" />}
              </div>

              {expandedId === circuit.id && (
                <div className="border-t border-stone-100 px-5 py-4 space-y-4">
                  {/* Stop list */}
                  {editStopsCircuitId === circuit.id ? (
                    <div className="space-y-3">
                      <p className="text-sm font-medium text-stone-700">Edit Stops</p>
                      {pendingStops.map((stop: PendingStop, idx: number) => {
                        const spot = spotMap.get(stop.spotId)
                        return (
                          <div key={idx} className="flex items-center gap-3 rounded-xl bg-stone-50 px-3 py-2">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-stone-200 text-xs font-bold text-stone-600 shrink-0">
                              {stop.sequence}
                            </span>
                            <span className="flex-1 text-sm text-stone-800 truncate">{spot?.name ?? stop.spotId}</span>
                            <div className="flex gap-1">
                              <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveStop(idx, "up")} disabled={idx === 0}><ChevronUp className="h-3 w-3" /></Button>
                              <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveStop(idx, "down")} disabled={idx === pendingStops.length - 1}><ChevronDown className="h-3 w-3" /></Button>
                              <Button type="button" variant="ghost" size="icon" className="h-6 w-6 text-red-500" onClick={() => removeStop(idx)}><Trash2 className="h-3 w-3" /></Button>
                            </div>
                          </div>
                        )
                      })}

                      <div className="flex gap-2">
                        <Select value={addSpotId} onValueChange={setAddSpotId}>
                          <SelectTrigger className="flex-1">
                            <SelectValue placeholder="Add a stop…" />
                          </SelectTrigger>
                          <SelectContent>
                            {publishedSpots.filter((s: SpotOption) => !pendingStops.some((p: PendingStop) => p.spotId === s.id)).map((s: SpotOption) => (
                              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button type="button" size="sm" variant="outline" onClick={addStop} disabled={!addSpotId}>Add</Button>
                      </div>

                      <div className="flex gap-2">
                        <Button type="button" variant="outline" size="sm" className="rounded-xl" onClick={() => setEditStopsCircuitId(null)}>Cancel</Button>
                        <Button type="button" size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={saveStops} disabled={isPending}>
                          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Stops"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {circuit.stops.length === 0 ? (
                        <p className="text-sm text-stone-400">No stops added yet.</p>
                      ) : (
                        circuit.stops.map((s: CircuitStop) => (
                          <div key={s.id} className="flex items-center gap-3 rounded-xl bg-stone-50 px-3 py-2">
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-stone-200 text-xs font-bold text-stone-600 shrink-0">{s.sequence}</span>
                            <span className="flex-1 text-sm text-stone-800">{s.spot.name}</span>
                            {s.spot.category && (
                              <span className="text-xs text-stone-500">{s.spot.category.name}</span>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {editStopsCircuitId !== circuit.id && (
                    <div className="flex gap-2 pt-1">
                      <Button type="button" size="sm" variant="outline" className="rounded-xl" onClick={() => startEditStops(circuit)}>
                        <GripVertical className="mr-1.5 h-3.5 w-3.5" />
                        Edit Stops
                      </Button>
                      <Button type="button" size="sm" variant="outline" className="rounded-xl" onClick={() => togglePublish(circuit)} disabled={isPending}>
                        {circuit.isPublished ? "Unpublish" : "Publish"}
                      </Button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Create circuit dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create Tourism Circuit</DialogTitle>
          </DialogHeader>
          {serverError && <p className="text-sm text-red-600">{serverError}</p>}
          <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input placeholder="Coastal Escape" {...register("name")} onBlur={onNameBlur} />
              {errors.name && <p className="text-xs text-red-600">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Slug</Label>
              <Input placeholder="coastal-escape" {...register("slug")} />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea rows={2} {...register("description")} />
            </div>
            <div className="space-y-1.5">
              <Label>Color (hex)</Label>
              <Input placeholder="#10b981" {...register("color")} />
            </div>
            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isPending} className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
