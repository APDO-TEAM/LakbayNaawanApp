"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Route, Plus, Trash2, Save, Loader2, ArrowUp, ArrowDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  createTravelGuideStepAction,
  updateTravelGuideStepAction,
  deleteTravelGuideStepAction,
  reorderTravelGuideStepsAction,
} from "@/app/admin/(protected)/travel-guides/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"

interface Step {
  id: string
  order: number
  title: string
  description: string
  transportType: string | null
  fromLocation: string | null
  toLocation: string | null
  transferPoint: string | null
  estimatedDuration: string | null
  estimatedFare: string | null
  bookingUrl: string | null
}

interface TravelGuideStepManagerProps {
  travelGuideId: string
  initialSteps: Step[]
}

interface DraftStep {
  id?: string
  order: number
  title: string
  description: string
  transportType: string
  fromLocation: string
  toLocation: string
  transferPoint: string
  estimatedDuration: string
  estimatedFare: string
  bookingUrl: string
}

function toDraft(s: Step): DraftStep {
  return {
    id: s.id,
    order: s.order,
    title: s.title,
    description: s.description,
    transportType: s.transportType ?? "",
    fromLocation: s.fromLocation ?? "",
    toLocation: s.toLocation ?? "",
    transferPoint: s.transferPoint ?? "",
    estimatedDuration: s.estimatedDuration ?? "",
    estimatedFare: s.estimatedFare ?? "",
    bookingUrl: s.bookingUrl ?? "",
  }
}

// Suggested values for a step's transport type; any other value can still be typed.
const TRANSPORT_TYPES = ["Plane", "Bus", "Van", "Ferry / Boat", "Jeepney", "Taxi", "Habal-habal", "Tricycle", "Walking"]

export function TravelGuideStepManager({ travelGuideId, initialSteps }: TravelGuideStepManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [steps, setSteps] = useState<DraftStep[]>(
    [...initialSteps].sort((a, b) => a.order - b.order).map(toDraft)
  )
  const [error, setError] = useState<string | null>(null)

  function addStep() {
    setSteps((prev) => [
      ...prev,
      {
        order: prev.length,
        title: "",
        description: "",
        transportType: "",
        fromLocation: "",
        toLocation: "",
        transferPoint: "",
        estimatedDuration: "",
        estimatedFare: "",
        bookingUrl: "",
      },
    ])
  }

  function updateStep(idx: number, patch: Partial<DraftStep>) {
    setSteps((prev) => prev.map((s, i) => (i === idx ? { ...s, ...patch } : s)))
  }

  function move(idx: number, dir: -1 | 1) {
    const reordered = (() => {
      const next = [...steps]
      const target = idx + dir
      if (target < 0 || target >= next.length) return null
      ;[next[idx], next[target]] = [next[target], next[idx]]
      return next.map((s, i) => ({ ...s, order: i }))
    })()
    if (!reordered) return

    setSteps(reordered)

    // Persist immediately — only already-saved steps (with an id) can be
    // reordered server-side; unsaved drafts just keep their new local order.
    const savedIds = reordered.filter((s) => s.id).map((s) => s.id!)
    if (savedIds.length > 1) {
      startTransition(async () => {
        await reorderTravelGuideStepsAction(travelGuideId, savedIds)
        router.refresh()
      })
    }
  }

  async function removeStep(idx: number) {
    const step = steps[idx]
    if (!step.id) {
      setSteps((prev) => prev.filter((_, i) => i !== idx))
      return
    }
    if (!(await confirm({ title: "Delete this step?", description: "The step is removed from the travel guide.", confirmLabel: "Delete Step", tone: "danger" }))) return
    startTransition(async () => {
      await deleteTravelGuideStepAction(step.id!, travelGuideId)
      setSteps((prev) => prev.filter((_, i) => i !== idx))
      router.refresh()
    })
  }

  function saveStep(idx: number) {
    setError(null)
    const step = steps[idx]
    if (!step.title.trim() || !step.description.trim()) {
      setError("Each step needs a title and description.")
      return
    }

    const payload = {
      title: step.title.trim(),
      description: step.description.trim(),
      transportType: step.transportType.trim() || undefined,
      fromLocation: step.fromLocation.trim() || undefined,
      toLocation: step.toLocation.trim() || undefined,
      transferPoint: step.transferPoint.trim() || undefined,
      estimatedDuration: step.estimatedDuration.trim() || undefined,
      estimatedFare: step.estimatedFare.trim() || undefined,
      bookingUrl: step.bookingUrl.trim() || undefined,
    }

    startTransition(async () => {
      const result = step.id
        ? await updateTravelGuideStepAction(step.id, travelGuideId, payload)
        : await createTravelGuideStepAction(travelGuideId, step.order, payload)
      if (!result.success) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
      <datalist id="travel-guide-transport-types">
        {TRANSPORT_TYPES.map((t) => <option key={t} value={t} />)}
      </datalist>
      <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50">
          <Route className="h-5 w-5 text-sky-600" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-stone-900">Step-by-Step Directions</h3>
          <p className="text-xs text-stone-500">Ordered steps a traveler follows from this city to Naawan.</p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {steps.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-stone-200 px-6 py-8 text-center">
            <Route className="h-8 w-8 text-stone-300 mx-auto mb-2" />
            <p className="text-sm text-stone-500">No steps added yet.</p>
          </div>
        )}

        <div className="space-y-3">
          {steps.map((step, idx) => (
            <div key={step.id ?? `new-${idx}`} className="rounded-xl border border-stone-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700">
                  {idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => move(idx, -1)} disabled={idx === 0}>
                    <ArrowUp className="h-3.5 w-3.5" />
                  </Button>
                  <Button type="button" variant="ghost" size="icon" className="h-6 w-6" onClick={() => move(idx, 1)} disabled={idx === steps.length - 1}>
                    <ArrowDown className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>

              <Input
                placeholder="Step title (e.g. Ride a bus from Manila to Cagayan de Oro)"
                value={step.title}
                onChange={(e) => updateStep(idx, { title: e.target.value })}
              />
              <Textarea
                rows={2}
                placeholder="Detailed instructions for this step"
                value={step.description}
                onChange={(e) => updateStep(idx, { description: e.target.value })}
              />
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  placeholder="From (e.g. Manila)"
                  value={step.fromLocation}
                  onChange={(e) => updateStep(idx, { fromLocation: e.target.value })}
                />
                <Input
                  placeholder="To (e.g. Cagayan de Oro)"
                  value={step.toLocation}
                  onChange={(e) => updateStep(idx, { toLocation: e.target.value })}
                />
                <Input
                  placeholder="Airport / Port / Terminal / Transfer point"
                  value={step.transferPoint}
                  onChange={(e) => updateStep(idx, { transferPoint: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  list="travel-guide-transport-types"
                  placeholder="Transport type — pick or type"
                  value={step.transportType}
                  onChange={(e) => updateStep(idx, { transportType: e.target.value })}
                />
                <Input
                  placeholder="Estimated duration (e.g. ~14 hours)"
                  value={step.estimatedDuration}
                  onChange={(e) => updateStep(idx, { estimatedDuration: e.target.value })}
                />
                <Input
                  placeholder="Estimated fare (e.g. ₱800–1,200)"
                  value={step.estimatedFare}
                  onChange={(e) => updateStep(idx, { estimatedFare: e.target.value })}
                />
              </div>
              <Input
                placeholder="Booking / info link (optional, e.g. airline or ferry booking page)"
                value={step.bookingUrl}
                onChange={(e) => updateStep(idx, { bookingUrl: e.target.value })}
              />

              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => removeStep(idx)} disabled={isPending} className="rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700">
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Remove
                </Button>
                <Button type="button" size="sm" onClick={() => saveStep(idx)} disabled={isPending} className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white">
                  {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                  Save
                </Button>
              </div>
            </div>
          ))}
        </div>

        <Button type="button" variant="outline" size="sm" onClick={addStep} className="rounded-xl gap-2">
          <Plus className="h-4 w-4" />
          Add Step
        </Button>

        {error && <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{error}</p>}
      </div>
    </div>
  )
}
