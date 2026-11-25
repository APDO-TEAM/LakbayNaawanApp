"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, AlertCircle, CheckCircle2, Info, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MultiSelect } from "@/components/shared/multi-select"
import { FORM_TRANSPORT_TYPES, TRANSPORT_TYPE_LABELS, type TransportRouteBatchInput } from "@/lib/validations/transport-route.schema"
import { saveTransportRoutesAction } from "@/app/admin/(protected)/transport-routes/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"

type TransportType = TransportRouteBatchInput["transportTypes"][number]

interface TransportRouteFormProps {
  mode: "create" | "edit"
  routeId?: string
  defaultValues?: Partial<TransportRouteBatchInput>
  spots: { id: string; name: string }[]
}

/**
 * Add / Edit Transportation Route (#240, the approved mock-up): one From location, several To
 * locations and ride types (Habal-habal, Bajaj, Motorcycle, Walking) that share one fare. Saving
 * registers each destination × ride; combinations already registered are left as they are.
 */
export function TransportRouteForm({ mode, routeId, defaultValues, spots }: TransportRouteFormProps) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const [from, setFrom] = useState(defaultValues?.fromSpotId ?? "")
  const [to, setTo] = useState<string[]>(defaultValues?.toSpotIds ?? [])
  const [types, setTypes] = useState<string[]>(defaultValues?.transportTypes ?? [])
  const [fare, setFare] = useState(defaultValues?.fare != null ? String(defaultValues.fare) : "")
  const [both, setBoth] = useState(defaultValues?.isBidirectional ?? true)
  const [active, setActive] = useState(defaultValues?.isActive ?? true)
  const [dirty, setDirty] = useState(false)
  const [ok, setOk] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dupWarning, setDupWarning] = useState<string | null>(null)
  const TYPE_LABEL = (t: string) => TRANSPORT_TYPE_LABELS[t as TransportType] ?? t

  // An older route keeps its own ride type available on Edit (e.g. Tricycle)
  const typeOptions = [...new Set<string>([...FORM_TRANSPORT_TYPES, ...(defaultValues?.transportTypes ?? [])])]
    .map((t) => ({ value: t, label: TRANSPORT_TYPE_LABELS[t as TransportType] }))
  const walkingOnly = types.length > 0 && types.every((t) => t === "WALKING")
  const touch = () => { setDirty(true); setOk(null) }

  async function cancel() {
    if (dirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push("/admin/transport-routes")
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setOk(null); setError(null); setDupWarning(null)
    if (!from) { setError("Select a From location"); return }
    if (!to.length) { setError("Select at least one To location"); return }
    if (!types.length) { setError("Select at least one transport type"); return }
    const amount = walkingOnly ? 0 : Number(fare)
    if (!walkingOnly && (fare.trim() === "" || !Number.isFinite(amount) || amount < 0)) { setError("Enter the fare price"); return }
    startTransition(async () => {
      const r = await saveTransportRoutesAction({ fromSpotId: from, toSpotIds: to, transportTypes: types, fare: amount, isBidirectional: both, isActive: active }, mode === "edit" ? routeId : undefined)
      if (!r.success) { setError(r.error); return }
      const n = r.data.created + r.data.updated
      setDirty(false)
      setOk(`${n} fare route${n === 1 ? "" : "s"} saved.`)
      // #332: tell which selected combinations already existed (left as they were)
      setDupWarning(r.data.duplicates.length ? `This transportation fare route already exists: ${r.data.duplicates.map((d) => `${d.to} (${TYPE_LABEL(d.type)})${d.deactivated ? " — deactivated" : ""}`).join(", ")}. Existing fares were not changed; use Edit to change a fare.` : null)
      if (mode === "create" && !r.data.duplicates.length) setTimeout(() => router.push("/admin/transport-routes"), 1200)
      else router.refresh()
    })
  }

  const spotOptions = spots.filter((s) => s.id !== from).map((s) => ({ value: s.id, label: s.name }))

  return (
    <form onSubmit={submit} noValidate aria-label="Transportation Route" className="space-y-5 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
      <p className="flex items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />One fare can apply to several destinations and one or more transport types. Each combination is saved as its own fare route.
      </p>
      {ok && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" />{ok}</p>}
      {error && <p role="alert" className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><AlertCircle className="h-4 w-4" />{error}</p>}
      {dupWarning && <p role="alert" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{dupWarning}</p>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="fromSpot">From Location <span className="text-red-500">*</span></Label>
          <select id="fromSpot" value={from} onChange={(e) => { touch(); setFrom(e.target.value); setTo((t) => t.filter((x) => x !== e.target.value)) }} className="h-10 w-full rounded-xl border border-stone-200 bg-white px-3 text-sm">
            <option value="">Select From Location</option>
            {spots.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="toSpots">To Location <span className="text-red-500">*</span></Label>
          <MultiSelect id="toSpots" label="To Location" searchable options={spotOptions} value={to} onChange={(v) => { touch(); setTo(v) }} placeholder="Select destinations" />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="transportTypes">Transport Type <span className="text-red-500">*</span></Label>
          <MultiSelect id="transportTypes" label="Transport Type" options={typeOptions} value={types} onChange={(v) => { touch(); setTypes(v) }} placeholder="Select transport types" maxTags={4} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="fare">Fare Price (₱) <span className="text-red-500">*</span></Label>
          <Input id="fare" type="number" min={0} step="any" inputMode="decimal" placeholder="e.g. 20" disabled={walkingOnly}
            value={walkingOnly ? "0" : fare} onChange={(e) => { touch(); setFare(e.target.value) }} className="h-10 rounded-xl" />
          {types.includes("WALKING") && <p className="text-xs text-stone-500">Walking is free; this fare applies to the other transport types.</p>}
        </div>
      </div>

      <label className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
        <input id="isBidirectional" type="checkbox" checked={both} onChange={(e) => { touch(); setBoth(e.target.checked) }} className="mt-0.5 h-4 w-4 accent-emerald-600" />
        <span><span className="block text-sm font-medium text-stone-900">Use same fare for reverse route</span>
          <span className="block text-xs text-stone-500">The fare also applies from the To location(s) back to the From location. Turn this off if the reverse direction has a different official fare.</span></span>
      </label>
      <label className="flex items-start gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4">
        <input id="isActive" type="checkbox" checked={active} onChange={(e) => { touch(); setActive(e.target.checked) }} className="mt-0.5 h-4 w-4 accent-emerald-600" />
        <span><span className="block text-sm font-medium text-stone-900">Active</span>
          <span className="block text-xs text-stone-500">Only active routes are used when pricing itinerary transportation.</span></span>
      </label>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" className="rounded-xl" onClick={cancel} disabled={isPending}>Cancel</Button>
        <Button type="submit" disabled={isPending} className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
          {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save Transportation Route
        </Button>
      </div>
    </form>
  )
}
