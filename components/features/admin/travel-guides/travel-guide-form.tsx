"use client"

import { useEffect, useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { AlertCircle, CheckCircle2, Eye, Loader2, Lock, MapPin, Plus, Save, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { cn } from "@/lib/utils"
import { formatCurrency } from "@/lib/utils/format"
import { NAAWAN_PRESET_LOCATIONS } from "@/lib/utils/geo"
import { FORM_TRANSPORT_TYPES, TRANSPORT_TYPES, TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { TRAVEL_GUIDE_START, type SpotTravelGuideInput } from "@/lib/validations/spot-travel-guide.schema"
import { guideShape } from "@/lib/utils/travel-guide-shape"
import { mapsRouteUrl, TravelGuideCard } from "@/components/features/travel-guide/travel-guide-card"
import { createSpotTravelGuideAction, getRouteInfoAction, updateSpotTravelGuideAction } from "@/app/admin/(protected)/travel-guides/actions"

type TransportType = (typeof TRANSPORT_TYPES)[number]
interface RouteOption { id: string; transportType: TransportType; fare: number; fromId: string; toId: string; bothWays: boolean; from: string; to: string }
interface SpotOption { id: string; name: string; lat: number; lng: number; barangay: string | null; guideId: string | null }
type Ride = { transportType: TransportType; fareRouteId: string | null }

interface TravelGuideFormProps {
  mode: "create" | "edit"
  guideId?: string
  spots: SpotOption[]
  routes: RouteOption[]
  terminalId: string | null
  defaultValues?: Partial<SpotTravelGuideInput>
}

const TERMINAL = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === "bus-terminal")!
const label = (t: string) => TRANSPORT_TYPE_LABELS[t as TransportType] ?? t
const field = "h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm"

/**
 * Add / Edit Travel Guide (#239, the approved mock-up): tourist spot and the fixed start, the rides that
 * follow the same route (checkboxes), each ride's registered fare route, the instructions, and the route's
 * distance and time from the map — with a Live Preview of what tourists will see.
 */
export function TravelGuideForm({ mode, guideId, spots, routes, terminalId, defaultValues }: TravelGuideFormProps) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const initial = useMemo(() => {
    const steps = defaultValues?.steps ?? []
    const shape = guideShape(steps.map((s) => ({ ...s, fareRouteId: s.fareRouteId ?? null, fare: s.fare ?? null })))
    // An older guide (ordered rides) opens with its rides and their instructions, one per line
    return shape.kind === "options"
      ? { rides: shape.rides.map((r) => ({ transportType: r.transportType as TransportType, fareRouteId: r.fareRouteId })), instructions: shape.instructions }
      : { rides: [...new Map(steps.map((s) => [s.transportType, { transportType: s.transportType, fareRouteId: s.fareRouteId ?? null }])).values()], instructions: steps.map((s) => s.instruction).filter(Boolean) }
  }, [defaultValues])
  const [spotId, setSpotId] = useState(defaultValues?.spotId ?? "")
  const [rides, setRides] = useState<Ride[]>(initial.rides)
  const [instructions, setInstructions] = useState<string[]>(initial.instructions.length ? initial.instructions : [""])
  const [isActive, setIsActive] = useState(defaultValues?.isActive ?? true)
  const [routeInfo, setRouteInfo] = useState<{ spotId: string; info: { km: number; minutes: number } | null } | null>(null)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState<string | null>(null)

  const spot = spots.find((s) => s.id === spotId)
  // Distance and time come from the map route, for the selected spot (never typed in)
  useEffect(() => {
    if (!spotId) return
    let live = true
    getRouteInfoAction(spotId).then((r) => { if (live) setRouteInfo({ spotId, info: r.success ? r.data : null }) })
    return () => { live = false }
  }, [spotId])
  const route = routeInfo?.spotId === spotId ? routeInfo : null

  // Registered fare routes between the terminal and a spot, for one ride type
  const routesFor = (t: TransportType, sid = spotId) => routes.filter((r) => r.transportType === t && sid && terminalId &&
    ((r.fromId === terminalId && r.toId === sid) || (r.bothWays && r.fromId === sid && r.toId === terminalId)))
  const fareOf = (ride: Ride) => routes.find((r) => r.id === ride.fareRouteId)?.fare ?? null

  function touch() { setDirty(true); setSaved(null) }
  function toggle(t: TransportType, on: boolean) {
    touch()
    setRides((cur) => on
      ? [...cur, { transportType: t, fareRouteId: t === "WALKING" ? null : routesFor(t)[0]?.id ?? null }]
      : cur.filter((r) => r.transportType !== t))
  }
  function pickSpot(id: string) {
    touch()
    setSpotId(id)
    // The rides keep their type; each takes the new spot's registered route
    setRides((cur) => cur.map((r) => ({ ...r, fareRouteId: r.transportType === "WALKING" ? null : routesFor(r.transportType, id)[0]?.id ?? null })))
  }

  const rideNames = rides.map((r) => label(r.transportType)).join(" or ")
  const suggested = spot && rides.length ? [
    `From ${TRAVEL_GUIDE_START}, take a ${rideNames}.`,
    `Tell the driver you're going to ${spot.name}${spot.barangay ? ` in Brgy. ${spot.barangay}` : ""}.`,
    `Get off at ${spot.name}.`,
  ] : []
  const lines = instructions.map((l) => l.trim()).filter(Boolean)

  async function cancel() {
    if (dirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push("/admin/travel-guides")
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setSaved(null)
    if (!spot) { setError("Select a tourist spot"); return }
    if (!rides.length) { setError("Choose at least one transportation"); return }
    if (!lines.length) { setError("Add at least one instruction"); return }
    // Each ride is stored with the shared instructions (one per line) and its registered fare route
    const data: SpotTravelGuideInput = {
      spotId,
      isActive,
      estimatedTravelTime: route?.info ? `~${route.info.minutes} min` : null,
      steps: rides.map((r) => ({ transportType: r.transportType, instruction: lines.join("\n"), boardingLocation: TRAVEL_GUIDE_START, dropOffLocation: spot.name, fareRouteId: r.fareRouteId, fare: r.transportType === "WALKING" ? 0 : null })),
    }
    startTransition(async () => {
      const r = mode === "create" ? await createSpotTravelGuideAction(data) : await updateSpotTravelGuideAction(guideId!, data)
      if (!r.success) { setError(r.error); return }
      setDirty(false)
      setSaved(mode === "create" ? "Travel Guide added." : "Changes saved.")
      if (mode === "create") router.push("/admin/travel-guides")
      else router.refresh()
    })
  }

  const sectionTitle = "text-base font-bold text-stone-900"
  const sectionHint = "text-xs text-stone-500"
  const priced = rides.filter((r) => r.transportType !== "WALKING")

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <form onSubmit={submit} noValidate aria-label="Travel Guide" className="space-y-5 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="guideSpot" className="text-sm font-semibold text-stone-900">Tourist Spot <span className="text-red-500">*</span></label>
            <select id="guideSpot" value={spotId} onChange={(e) => pickSpot(e.target.value)} className={field}>
              <option value="">Select a tourist spot</option>
              {spots.map((s) => (
                <option key={s.id} value={s.id} disabled={!!s.guideId && s.guideId !== guideId}>{s.name}{s.guideId && s.guideId !== guideId ? " (has a guide)" : ""}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="guideStart" className="text-sm font-semibold text-stone-900">Starting Point</label>
            <div className="relative">
              <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-600" />
              <input id="guideStart" value={TRAVEL_GUIDE_START} readOnly className={cn(field, "bg-stone-50 pl-9 pr-9")} />
              <Lock className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            </div>
          </div>
        </div>

        <section aria-label="Choose Transportation" className="space-y-2 border-t border-stone-100 pt-5">
          <h2 className={sectionTitle}>Choose Transportation</h2>
          <p className={sectionHint}>Select one or more transportation types that follow the same route and instructions.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1">
            {/* The registered ride types (#240), plus any older type this guide already uses */}
            {[...new Set<TransportType>([...FORM_TRANSPORT_TYPES, ...rides.map((r) => r.transportType)])].map((t) => (
              <label key={t} className="flex cursor-pointer items-center gap-2 text-sm text-stone-800">
                <input type="checkbox" checked={rides.some((r) => r.transportType === t)} onChange={(e) => toggle(t, e.target.checked)} className="h-4 w-4 rounded border-stone-300 accent-emerald-600" />
                {label(t)}
              </label>
            ))}
          </div>
        </section>

        <section aria-label="Select Fare Route" className="space-y-2 border-t border-stone-100 pt-5">
          <h2 className={sectionTitle}>Select Fare Route</h2>
          <p className={sectionHint}>The registered fare for each selected transportation, from Transportation Fare Routes.</p>
          {!priced.length ? <p className="text-sm text-stone-400">{rides.length ? "Walking has no fare." : "Choose a transportation first."}</p> : priced.map((r) => {
            const options = routesFor(r.transportType)
            const fare = fareOf(r)
            return (
              <div key={r.transportType} className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[120px_minmax(0,1fr)_auto]">
                <span className="text-sm font-semibold text-stone-900">{label(r.transportType)}</span>
                <select aria-label={`${label(r.transportType)} fare route`} value={r.fareRouteId ?? ""} onChange={(e) => { touch(); setRides((cur) => cur.map((x) => x.transportType === r.transportType ? { ...x, fareRouteId: e.target.value || null } : x)) }} className={field}>
                  {options.length === 0 && <option value="">No registered {label(r.transportType)} route to this spot</option>}
                  {options.map((o) => <option key={o.id} value={o.id}>{o.from} → {o.to}</option>)}
                </select>
                {fare != null
                  ? <span className="whitespace-nowrap text-sm font-bold text-emerald-800">{formatCurrency(fare)} <span className="ml-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Registered Fare</span></span>
                  : <span className="whitespace-nowrap text-sm font-semibold text-amber-700">Fare Not Registered · <Link href={`/admin/transport-routes/new${terminalId && spotId ? `?from=${terminalId}&to=${spotId}&type=${r.transportType}` : ""}`} className="underline">Register a fare</Link></span>}
              </div>
            )
          })}
        </section>

        <section aria-label="How to Get There" className="space-y-2 border-t border-stone-100 pt-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className={sectionTitle}>How to Get There</h2>
              <p className={sectionHint}>Write the step-by-step instructions that tourists will follow.</p>
            </div>
            {suggested.length > 0 && lines.length === 0 && (
              <Button type="button" variant="outline" size="sm" className="rounded-lg" onClick={() => { touch(); setInstructions(suggested) }}>Use suggested steps</Button>
            )}
          </div>
          {instructions.map((line, i) => (
            <div key={i} className="flex items-center gap-2">
              <Input aria-label={`Instruction ${i + 1}`} value={line} maxLength={200} placeholder={suggested[i] ?? "e.g. Get off at the resort gate."}
                onChange={(e) => { touch(); setInstructions((cur) => cur.map((x, j) => (j === i ? e.target.value : x))) }} className="h-10 rounded-xl" />
              <button type="button" aria-label={`Remove instruction ${i + 1}`} onClick={() => { touch(); setInstructions((cur) => cur.length > 1 ? cur.filter((_, j) => j !== i) : [""]) }}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" className="rounded-lg border-emerald-200 text-emerald-800" onClick={() => { touch(); setInstructions((cur) => [...cur, ""]) }}>
            <Plus className="mr-1 h-4 w-4" />Add Instruction
          </Button>
        </section>

        <section aria-label="Route Details" className="space-y-2 border-t border-stone-100 pt-5">
          <h2 className={sectionTitle}>Route Details</h2>
          <p className={sectionHint}>The distance and travel time come from the map route, automatically.</p>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-sm">
            <div>
              <p className="font-semibold text-stone-900">Route: {TRAVEL_GUIDE_START} → {spot?.name ?? "—"}</p>
              <p aria-label="Route distance and time" className="mt-0.5 text-stone-700">
                {!spot ? "Select a tourist spot" : !route ? <span className="inline-flex items-center gap-1.5"><Loader2 className="h-3.5 w-3.5 animate-spin" />Getting the route…</span>
                  : route.info ? <><strong>{route.info.km.toFixed(1)} km</strong> · <strong>~{route.info.minutes} min</strong></>
                  : <span className="font-semibold text-amber-700">Route Information Unavailable</span>}
              </p>
            </div>
            {spot && <a href={mapsRouteUrl(TERMINAL, spot)} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50">View Route on Map</a>}
          </div>
          <p className="text-[11px] text-stone-500">Calculated from OpenStreetMap road data for the selected route. Read-only.</p>
        </section>

        <label className="flex items-center gap-2 border-t border-stone-100 pt-5 text-sm font-medium text-stone-900">
          <input id="guideActive" type="checkbox" checked={isActive} onChange={(e) => { touch(); setIsActive(e.target.checked) }} className="h-4 w-4 rounded border-stone-300 accent-emerald-600" />
          Active <span className="font-normal text-stone-500">— shown on the tourist spot&apos;s page</span>
        </label>

        {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</p>}
        {saved && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" />{saved}</p>}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={cancel} disabled={isPending} className="rounded-xl">Cancel</Button>
          <Button type="submit" disabled={isPending} className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
            {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}{mode === "create" ? "Save Travel Guide" : "Update Travel Guide"}
          </Button>
        </div>
      </form>

      {/* What tourists will see, as it's being edited */}
      <aside aria-label="Live Preview" className="h-fit space-y-3 rounded-2xl bg-emerald-50 p-4 xl:sticky xl:top-6">
        <div className="flex items-start gap-2">
          <Eye className="mt-0.5 h-5 w-5 text-emerald-700" />
          <div>
            <h2 className="font-bold text-stone-900">Live Preview</h2>
            <p className="text-xs text-stone-600">This is how the travel guide will appear to tourists.</p>
          </div>
        </div>
        <div className="rounded-2xl bg-white p-4">
          <h3 className="mb-3 font-bold text-stone-900">How to Get There</h3>
          {!spot || !rides.length ? <p className="text-sm text-stone-400">Choose a tourist spot and a transportation.</p> : (
            <TravelGuideCard stacked className="text-sm"
              ride={rides.map((r) => label(r.transportType)).join(" / ")}
              km={route?.info?.km ?? null} minutes={route?.info?.minutes ?? 0}
              travelTime={route && !route.info ? "Route Information Unavailable" : route?.info ? `~${route.info.minutes} min` : "…"}
              fare={null} registered fares={priced.map((r) => ({ label: label(r.transportType), fare: fareOf(r) }))}
              steps={lines} note={lines.length ? null : "Travel instructions not yet available."}
              mapsUrl={mapsRouteUrl(TERMINAL, spot)} />
          )}
        </div>
      </aside>
    </div>
  )
}
