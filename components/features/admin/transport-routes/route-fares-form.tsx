"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { toast } from "@/components/shared/toast"
import { ROUTE_FORM_TYPES, SHOWN_ROUTE_TYPES, TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { saveRouteFaresAction } from "@/app/admin/(protected)/transport-routes/actions"
import { cn } from "@/lib/utils"

type Shown = (typeof SHOWN_ROUTE_TYPES)[number]
export interface FareDefault { transportType: string; fare: number; isBidirectional: boolean; isActive: boolean }
type Draft = { type: Shown; saved: FareDefault | null; fare: string; both: boolean; active: boolean }

/**
 * Edit a grouped route (#405): Motorcycle, Bajaj and Habal-habal each have their own fare, direction and
 * status. A blank fare on a ride type this route doesn't have yet isn't added.
 */
export function RouteFaresForm({ from, to, fares, reverseTypes }: {
  from: { id: string; name: string }
  to: { id: string; name: string }
  fares: FareDefault[]
  /** Ride types registered on the way back — they can't be added here again */
  reverseTypes: string[]
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [dirty, setDirty] = useState(false)
  const [drafts, setDrafts] = useState<Draft[]>(() => SHOWN_ROUTE_TYPES
    .filter((t) => (ROUTE_FORM_TYPES as readonly string[]).includes(t) || fares.some((f) => f.transportType === t))
    .map((type) => {
      const saved = fares.find((f) => f.transportType === type) ?? null
      return { type, saved, fare: saved ? String(saved.fare) : "", both: saved?.isBidirectional ?? fares[0]?.isBidirectional ?? true, active: saved?.isActive ?? true }
    }))
  const set = (type: Shown, patch: Partial<Draft>) => { setDrafts((l) => l.map((d) => (d.type === type ? { ...d, ...patch } : d))); setDirty(true); setError(null) }

  async function cancel() {
    if (dirty && !(await confirm({ title: "Discard your changes?", description: "You have unsaved changes on this form. They will be lost.", confirmLabel: "Discard Changes", cancelLabel: "Keep Editing", tone: "danger" }))) return
    router.push("/admin/transport-routes")
  }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    const chosen = drafts.filter((d) => d.saved || d.fare.trim() !== "")
    const bad = chosen.find((d) => d.fare.trim() === "" || !Number.isFinite(Number(d.fare)) || Number(d.fare) < 0)
    if (bad) { setError(`Enter the ${TRANSPORT_TYPE_LABELS[bad.type]} fare. To stop using it, turn off Active.`); return }
    if (!chosen.length) { setError("Enter at least one fare"); return }
    startTransition(async () => {
      const r = await saveRouteFaresAction({ fromSpotId: from.id, toSpotId: to.id, fares: chosen.map((d) => ({ transportType: d.type, fare: Number(d.fare), isBidirectional: d.both, isActive: d.active })) })
      if (!r.success) { setError(r.error); toast.error(r.error); return }
      toast.success(r.data.duplicates.length
        ? `Fare route updated. ${r.data.duplicates.map((t) => TRANSPORT_TYPE_LABELS[t as Shown]).join(", ")} is already registered on the way back, so it wasn't added.`
        : "Fare route updated.")
      setDirty(false)
      router.push("/admin/transport-routes")
      router.refresh()
    })
  }

  return (
    <form onSubmit={submit} noValidate aria-label="Transportation Route" className="max-w-3xl space-y-5 rounded-2xl border border-stone-200 bg-white p-4 sm:p-6">
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      <p className="rounded-xl bg-[#F5F6F5] px-4 py-3 text-sm font-semibold text-[#202520]">{from.name} → {to.name}</p>

      <div className="divide-y divide-stone-100 rounded-xl border border-stone-200">
        {drafts.map((d) => {
          const name = TRANSPORT_TYPE_LABELS[d.type]
          const onReverse = !d.saved && reverseTypes.includes(d.type)
          return (
            <fieldset key={d.type} aria-label={name} disabled={onReverse} className="grid grid-cols-2 items-center gap-x-4 gap-y-3 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_9rem_auto_auto]">
              <p className="col-span-2 sm:col-span-1">
                <span className="block text-sm font-semibold text-[#202520]">{name}</span>
                {onReverse ? <span className="text-xs text-stone-500">Already registered as {to.name} → {from.name}</span>
                  : !d.saved ? <span className="text-xs text-stone-500">Not added yet — enter a fare to add it</span>
                  : !d.active && <span className="text-xs font-medium text-[#D97706]">Deactivated</span>}
              </p>
              {!onReverse && <>
                <label className="relative col-span-2 block sm:col-span-1">
                  <span aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-stone-500">₱</span>
                  <input type="number" min={0} step="any" inputMode="decimal" aria-label={`${name} fare`} value={d.fare} disabled={d.type === "WALKING"} placeholder="Fare"
                    onChange={(e) => set(d.type, { fare: e.target.value })} className={cn("h-10 w-full rounded-xl border border-stone-200 pl-7 pr-2 text-sm", d.type === "WALKING" && "bg-stone-50 text-stone-500")} />
                </label>
                <label className="flex items-center gap-2 text-sm text-stone-700"><Switch className="data-checked:bg-[#115C35]" aria-label={`${name}: both ways`} checked={d.both} onCheckedChange={(v) => set(d.type, { both: v })} />Both ways</label>
                <label className="flex items-center gap-2 text-sm text-stone-700"><Switch className="data-checked:bg-[#115C35]" aria-label={`${name}: active`} checked={d.active} onCheckedChange={(v) => set(d.type, { active: v })} />Active</label>
              </>}
            </fieldset>
          )
        })}
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" className="rounded-xl" onClick={cancel} disabled={isPending}>Cancel</Button>
        <Button type="submit" disabled={isPending} className="rounded-xl bg-[#115C35] text-white hover:bg-[#0d4a2a]">
          {isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}Save Changes
        </Button>
      </div>
    </form>
  )
}
