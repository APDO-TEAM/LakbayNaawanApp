"use client"

import { useEffect, useState, useTransition } from "react"
import { AlertCircle, Archive, Loader2, ShieldCheck, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { deleteSpotAction, getSpotDeletionImpactAction } from "@/app/admin/(protected)/destinations/actions"
import type { SpotDeletionImpact } from "@/lib/services/tourist-spots.service"
import { toast } from "@/components/shared/toast"

const n = (x: number, one: string, many = `${one}s`) => `${x.toLocaleString()} ${x === 1 ? one : many}`

/**
 * Permanent deletion of a tourist spot (#220): what will be removed and what will be kept, the Archive
 * alternative, and typing the spot's name to confirm. The delete runs as one transaction.
 */
export function DeleteSpotDialog({ id, name, open, onClose, onArchive, onDeleted }: {
  id: string
  name: string
  open: boolean
  onClose: () => void
  onArchive?: () => void
  onDeleted: () => void
}) {
  const [impact, setImpact] = useState<SpotDeletionImpact | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [typed, setTyped] = useState("")
  const [pending, start] = useTransition()

  useEffect(() => {
    if (!open) return
    let live = true
    getSpotDeletionImpactAction(id).then((r) => {
      if (!live) return
      if (r.success) setImpact(r.data)
      else setError(r.error)
    })
    return () => { live = false }
  }, [open, id])

  function close() {
    if (pending) return
    setTyped(""); setError(null); setImpact(null)
    onClose()
  }

  function confirm() {
    setError(null)
    start(async () => {
      const r = await deleteSpotAction(id, typed)
      if (!r.success) { toast.error(r.error); setError(r.error); return }
      toast.success("Deleted successfully.")
      setTyped(""); setImpact(null)
      onDeleted()
    })
  }

  const r = impact?.removed, k = impact?.kept
  const removed = r ? [
    r.feedbacks && n(r.feedbacks, "review"),
    r.itineraryStops && `${n(r.itineraryStops, "stop")} in ${n(r.plans, "saved itinerary", "saved itineraries")} (the rest of each plan stays)`,
    r.qrCodes && n(r.qrCodes, "QR code"),
    r.images && n(r.images, "photo"),
    r.thingsToDo && n(r.thingsToDo, "Thing to Do", "Things to Do"),
    r.travelGuide && "its Travel Guide",
    r.fareRoutes && n(r.fareRoutes, "fare route"),
    r.savedPlaces && `${n(r.savedPlaces, "tourist")}' Saved Places entry`,
    r.circuitStops && n(r.circuitStops, "circuit stop"),
    impact?.manager?.removed && `the manager account ${impact.manager.email} (it manages nothing else)`,
  ].filter(Boolean) as string[] : []
  const kept = k ? [
    k.visitorLogs && `${n(k.visitorLogs, "visitor record")} (${n(k.visitors, "visitor")}). They stay in Visitor Records and reports, marked "${impact!.name} (deleted)".`,
    k.dinings && `${n(k.dinings, "dining place")}, no longer linked to this spot`,
    k.accommodations && `${n(k.accommodations, "accommodation")}, no longer linked to this spot`,
    k.activities && `${n(k.activities, "activity", "activities")}, no longer linked to this spot`,
    impact?.manager && !impact.manager.removed && `the manager account ${impact.manager.email} (it manages other places)`,
  ].filter(Boolean) as string[] : []
  const matches = !!impact && typed.trim().toLowerCase() === impact.name.trim().toLowerCase()

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close() }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Permanently delete &ldquo;{name}&rdquo;?</DialogTitle>
          <DialogDescription>
            This removes the tourist spot from the system for good. It can&apos;t be undone.
          </DialogDescription>
        </DialogHeader>

        {!impact && !error && <div className="flex justify-center py-6"><Loader2 className="h-6 w-6 animate-spin text-stone-400" aria-label="Checking related records" /></div>}

        {impact && (
          <div className="space-y-3 text-sm">
            <section aria-label="Will be removed" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3">
              <p className="flex items-center gap-2 font-semibold text-red-800"><Trash2 className="h-4 w-4" />Will be permanently removed</p>
              <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-red-900">
                <li>The tourist spot and its page</li>
                {removed.map((x) => <li key={x}>{x}</li>)}
              </ul>
            </section>
            {kept.length > 0 && (
              <section aria-label="Will be kept" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
                <p className="flex items-center gap-2 font-semibold text-emerald-800"><ShieldCheck className="h-4 w-4" />Will be kept</p>
                <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-emerald-900">{kept.map((x) => <li key={x}>{x}</li>)}</ul>
              </section>
            )}
            {onArchive && (
              <p className="text-stone-600">
                Only want to hide it from the public?{" "}
                <button type="button" onClick={() => { close(); onArchive() }} className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline">
                  <Archive className="h-3.5 w-3.5" />Archive it instead
                </button>{" "}(keeps everything).
              </p>
            )}
            <label className="block space-y-1.5">
              <span className="font-medium text-stone-800">Type <strong>{impact.name}</strong> to confirm</span>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" aria-label="Type the tourist spot's name to confirm" />
            </label>
          </div>
        )}

        {error && (
          <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={close} disabled={pending}>Cancel</Button>
          <Button onClick={confirm} disabled={!matches || pending} className="bg-red-600 text-white hover:bg-red-700">
            {pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Deleting…</> : "Permanently Delete"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
