"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { AlertCircle, ArrowDown, ArrowUp, CheckCircle2, Loader2, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { TRANSPORT_TYPES, TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { TRAVEL_GUIDE_START, type SpotTravelGuideInput, type TravelGuideStepInput } from "@/lib/validations/spot-travel-guide.schema"
import { fareLabel, stepFare, totalFare } from "@/lib/utils/travel-guide-fares"
import { createSpotTravelGuideAction, updateSpotTravelGuideAction } from "@/app/admin/(protected)/travel-guides/actions"

type TransportType = (typeof TRANSPORT_TYPES)[number]
interface RouteOption { id: string; transportType: TransportType; fare: number; from: string; to: string }
interface SpotOption { id: string; name: string; guideId: string | null }

interface TravelGuideFormProps {
  mode: "create" | "edit"
  guideId?: string
  spots: SpotOption[]
  routes: RouteOption[]
  defaultValues?: Partial<SpotTravelGuideInput>
}

const emptyStep = (): TravelGuideStepInput => ({ transportType: "BAJAJ", instruction: "", boardingLocation: "", dropOffLocation: "", fareRouteId: null, fare: null })
const field = "h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm"

/** Add / Edit Travel Guide (#163): tourist spot, ordered rides from Naawan Bus Terminal, time, status. */
export function TravelGuideForm({ mode, guideId, spots, routes, defaultValues }: TravelGuideFormProps) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const [spotId, setSpotId] = useState(defaultValues?.spotId ?? "")
  const [steps, setSteps] = useState<TravelGuideStepInput[]>(
    defaultValues?.steps?.length ? defaultValues.steps : [{ ...emptyStep(), boardingLocation: TRAVEL_GUIDE_START }]
  )
  const [time, setTime] = useState(defaultValues?.estimatedTravelTime ?? "")
  const [isActive, setIsActive] = useState(defaultValues?.isActive ?? true)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const routeById = new Map(routes.map((r) => [r.id, r]))
  const withRoute = (s: TravelGuideStepInput) => {
    const r = s.fareRouteId ? routeById.get(s.fareRouteId) : undefined
    return { fare: s.fare, fareRoute: r ? { fare: r.fare, isActive: true } : null }
  }
  const total = totalFare(steps.map(withRoute))
  const spotName = spots.find((s) => s.id === spotId)?.name

  function change(next: TravelGuideStepInput[]) { setSteps(next); setDirty(true) }
  function update(i: number, patch: Partial<TravelGuideStepInput>) { change(steps.map((s, j) => (j === i ? { ...s, ...patch } : s))) }
  function move(i: number, d: -1 | 1) {
    const next = [...steps]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    change(next)
  }
  function addStep() {
    // The next ride usually starts where the last one ended
    change([...steps, { ...emptyStep(), boardingLocation: steps.at(-1)?.dropOffLocation ?? "" }])
  }

  async function cancel() {
    if (dirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push("/admin/travel-guides")
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(null)
    if (!spotId) { setError("Select a tourist spot"); return }
    const data = { spotId, steps, estimatedTravelTime: time.trim() || null, isActive }
    startTransition(async () => {
      const r = mode === "create" ? await createSpotTravelGuideAction(data) : await updateSpotTravelGuideAction(guideId!, data)
      if (!r.success) { setError(r.error); return }
      setDirty(false)
      setSaved(mode === "create" ? "Travel Guide added." : "Changes saved.")
      router.push("/admin/travel-guides")
      router.refresh()
    })
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6" aria-label="Travel Guide">
      {saved && <div role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700"><CheckCircle2 className="h-4 w-4" />{saved}</div>}
      {error && <div role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</div>}

      <section aria-label="Basic Information" className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
        <h2 className="font-bold text-stone-900">Basic Information</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="guideSpot">Tourist Spot <span className="text-red-500">*</span></Label>
            <select id="guideSpot" value={spotId} onChange={(e) => { setSpotId(e.target.value); setDirty(true) }} className={field}>
              <option value="">Select a tourist spot</option>
              {spots.map((s) => (
                <option key={s.id} value={s.id} disabled={!!s.guideId && s.guideId !== guideId}>
                  {s.name}{s.guideId && s.guideId !== guideId ? " (has a guide)" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="guideStart">Starting Point</Label>
            <Input id="guideStart" value={TRAVEL_GUIDE_START} readOnly disabled />
          </div>
        </div>
      </section>

      <section aria-label="Transportation Steps" className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
        <div>
          <h2 className="font-bold text-stone-900">Transportation Steps</h2>
          <p className="text-sm text-stone-500">In travel order. Pick a registered fare route so the guide always shows its current fare, or enter the fare yourself. Leave it empty if unknown — tourists see &ldquo;Fare Not Available&rdquo;.</p>
        </div>
        <ol className="space-y-4">
          {steps.map((s, i) => {
            const matching = routes.filter((r) => r.transportType === s.transportType)
            const fare = stepFare(withRoute(s))
            return (
              <li key={i} aria-label={`Step ${i + 1}`} className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-stone-800">Step {i + 1}</p>
                  <div className="flex gap-1">
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Move step ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="icon" className="h-8 w-8" aria-label={`Move step ${i + 1} down`} disabled={i === steps.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                    <Button type="button" variant="ghost" size="sm" className="h-8 text-red-600 hover:bg-red-50 hover:text-red-700" disabled={steps.length === 1} onClick={() => change(steps.filter((_, j) => j !== i))}>
                      <Trash2 className="mr-1 h-3.5 w-3.5" />Remove Step
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor={`type-${i}`}>Transportation</Label>
                    <select id={`type-${i}`} value={s.transportType} className={field}
                      onChange={(e) => {
                        const t = e.target.value as TransportType
                        // A fare route of another vehicle no longer applies
                        update(i, { transportType: t, fareRouteId: s.fareRouteId && routeById.get(s.fareRouteId)?.transportType === t ? s.fareRouteId : null })
                      }}>
                      {TRANSPORT_TYPES.map((t) => <option key={t} value={t}>{TRANSPORT_TYPE_LABELS[t]}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`instruction-${i}`}>Instruction</Label>
                    <Input id={`instruction-${i}`} value={s.instruction} maxLength={200} placeholder={`e.g. Ride a ${TRANSPORT_TYPE_LABELS[s.transportType]}`} onChange={(e) => update(i, { instruction: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`board-${i}`}>Boarding Location</Label>
                    <Input id={`board-${i}`} value={s.boardingLocation} maxLength={120} placeholder="e.g. Naawan Bus Terminal" onChange={(e) => update(i, { boardingLocation: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`drop-${i}`}>Drop-off Location</Label>
                    <Input id={`drop-${i}`} value={s.dropOffLocation} maxLength={120} placeholder="e.g. the junction" onChange={(e) => update(i, { dropOffLocation: e.target.value })} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`route-${i}`}>Fare Source</Label>
                    <select id={`route-${i}`} value={s.fareRouteId ?? ""} className={field}
                      onChange={(e) => {
                        const r = routeById.get(e.target.value)
                        update(i, r
                          ? { fareRouteId: r.id, fare: null, boardingLocation: s.boardingLocation || r.from, dropOffLocation: s.dropOffLocation || r.to }
                          : { fareRouteId: null })
                      }}>
                      <option value="">Enter fare manually</option>
                      {matching.map((r) => <option key={r.id} value={r.id}>{r.from} → {r.to} · ₱{r.fare}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor={`fare-${i}`}>Fare (₱)</Label>
                    {s.fareRouteId ? (
                      <p id={`fare-${i}`} className="flex h-10 items-center rounded-xl border border-stone-200 bg-stone-100 px-3 text-sm text-stone-700">{fareLabel(fare)} · from Transport Fare Routes</p>
                    ) : (
                      <Input id={`fare-${i}`} type="number" min={0} step="any" placeholder="Leave empty if unknown" value={s.fare ?? ""}
                        onChange={(e) => update(i, { fare: e.target.value === "" ? null : Number(e.target.value) })} />
                    )}
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
        <Button type="button" variant="outline" className="rounded-xl" onClick={addStep} disabled={steps.length >= 10}>
          <Plus className="mr-2 h-4 w-4" />Add Another Step
        </Button>
      </section>

      <section aria-label="Additional Information" className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
        <h2 className="font-bold text-stone-900">Additional Information</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="guideTime">Estimated Total Travel Time</Label>
            <Input id="guideTime" value={time} maxLength={60} placeholder="e.g. 20–30 minutes" onChange={(e) => { setTime(e.target.value); setDirty(true) }} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="guideTotal">Total Fare</Label>
            <p id="guideTotal" aria-live="polite" className="flex h-10 items-center rounded-xl border border-stone-200 bg-stone-100 px-3 text-sm font-semibold text-stone-900">
              {fareLabel(total)}{total == null && <span className="ml-1 font-normal text-stone-500">— a ride has no fare yet</span>}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
          <input id="guideActive" type="checkbox" checked={isActive} onChange={(e) => { setIsActive(e.target.checked); setDirty(true) }} className="h-4 w-4 rounded border-stone-300 text-emerald-600" />
          <div>
            <label htmlFor="guideActive" className="cursor-pointer text-sm font-medium text-stone-900">Active</label>
            <p className="text-xs text-stone-500">Only an active guide is shown on {spotName ?? "the tourist spot"}&rsquo;s page.</p>
          </div>
        </div>
      </section>

      <div className="flex items-center justify-between gap-4">
        <Button type="button" variant="outline" className="rounded-xl" onClick={cancel} disabled={isPending}>Cancel</Button>
        <Button type="submit" disabled={isPending} className="min-w-[120px] rounded-xl bg-emerald-600 text-white hover:bg-emerald-700">
          {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : "Save"}
        </Button>
      </div>
    </form>
  )
}
