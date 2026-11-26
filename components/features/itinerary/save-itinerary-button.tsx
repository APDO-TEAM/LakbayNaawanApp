"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import Link from "next/link"
import { BookmarkPlus, CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"
import { saveItineraryAction, shareEligibilityAction } from "@/app/(public)/itinerary/actions"
import type { VisitorSnapshot } from "@/lib/services/visitor-plans.service"
import { rememberSavedItinerary } from "./saved-itineraries-store"

/** Title ideas from the trip's destinations, length and theme (#242 §8) — no AI needed. */
export function titleSuggestions(snapshot: VisitorSnapshot, themeLabel?: string): string[] {
  const days = snapshot.itinerary.numberOfDays
  const spots = snapshot.itinerary.days.flatMap((d) => d.timeline.flatMap((e) => (e.type === "STOP" ? [e.stop.spot] : [])))
  const text = spots.map((s) => `${s.name} ${s.category?.name ?? ""}`).join(" ").toLowerCase()
  const kind = /falls|spring|waterfall/.test(text) ? "Waterfalls" : /peak|mountain|ridge|hill/.test(text) ? "Mountain" : /beach|resort|cove|boulevard/.test(text) ? "Beach" : "Nature"
  const out = [
    `My ${days}-Day Naawan Adventure`,
    `Explore Naawan in ${days} Day${days === 1 ? "" : "s"}`,
    themeLabel && themeLabel !== "Naawan" ? `Naawan ${themeLabel} Trip` : `Naawan ${kind} Escape`,
    kind === "Waterfalls" ? "Waterfalls and Mountain Getaway" : kind === "Beach" ? "Naawan Relaxation Trip" : "Naawan Nature Escape",
    spots.length >= 2 ? `${spots[0].name} & ${spots[1].name}` : spots[0] ? `A Day at ${spots[0].name}` : "",
  ].filter((t) => t && t.length <= 80)
  return [...new Set(out)].slice(0, 5)
}

/**
 * Save Itinerary (#241, #242): no account or sign-in. Pick or type a title and choose whether to share
 * it with other travelers; it's kept for this browser (and a recovery link) in My Saved Itineraries.
 * Once saved the button is gone; any change to the plan makes it a new copy to save again.
 */
export function SaveItineraryButton({ savedKey, getSnapshot, themeLabel, defaultName, onSaved }: {
  /** The key of the itinerary as last saved; null while there are unsaved changes */
  savedKey: string | null
  getSnapshot: () => VisitorSnapshot | null
  themeLabel?: string
  defaultName?: string
  onSaved: (key: string, name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(defaultName ?? "")
  const [share, setShare] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ key: string; name: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const snapshot = open ? getSnapshot() : null
  // #323: copies and unchanged ready-made plans can be saved privately but not shared
  const [canShare, setCanShare] = useState<boolean | null>(null)
  const snapRef = useRef(getSnapshot)
  useEffect(() => { snapRef.current = getSnapshot })
  useEffect(() => {
    if (!open) return
    let live = true
    shareEligibilityAction(snapRef.current()).then((r) => { if (live) setCanShare(r.success ? r.data : false) })
    return () => { live = false }
  }, [open])
  const ideas = snapshot ? titleSuggestions(snapshot, themeLabel) : []

  function save() {
    const snap = getSnapshot()
    if (!snap) return
    setError(null)
    startTransition(async () => {
      const r = await saveItineraryAction({ name: name.trim(), share: share && canShare === true, snapshot: snap })
      if (!r.success) { setError(r.error); return }
      rememberSavedItinerary({ key: r.data.key, name: name.trim(), savedAt: new Date().toISOString() })
      setDone({ key: r.data.key, name: name.trim() })
      onSaved(r.data.key, name.trim())
    })
  }

  if (savedKey && !open) return null
  return (
    <>
      <Button size="sm" className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => { setDone(null); setError(null); setOpen(true) }}>
        <BookmarkPlus className="h-4 w-4" />Save Itinerary
      </Button>
      <Dialog open={open} onOpenChange={(o) => { if (!isPending) setOpen(o) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{done ? "Itinerary Saved" : "Save Itinerary"}</DialogTitle>
            <DialogDescription>
              {done ? "It's in My Saved Itineraries on this device. Keep the private link to open it anywhere." : "No account needed. Give your itinerary a title."}
            </DialogDescription>
          </DialogHeader>
          {done ? (
            <div className="space-y-2 text-sm">
              <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-800"><CheckCircle2 className="h-4 w-4" />{done.name}</p>
              <p className="text-stone-600">Private link: <span className="break-all font-mono text-xs text-stone-800">{typeof window !== "undefined" ? `${window.location.origin}/itinerary?saved=${done.key}` : ""}</span></p>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="itineraryTitle">Itinerary title</Label>
                <Input id="itineraryTitle" value={name} maxLength={80} placeholder="e.g. My Naawan Trip" onChange={(e) => setName(e.target.value)} />
              </div>
              {ideas.length > 0 && (
                <div role="group" aria-label="Title suggestions" className="flex flex-wrap gap-1.5">
                  {ideas.map((t) => (
                    <button key={t} type="button" onClick={() => setName(t)} aria-pressed={name === t}
                      className={cn("rounded-full border px-3 py-1 text-xs font-medium", name === t ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "border-stone-200 text-stone-700 hover:bg-stone-50")}>{t}</button>
                  ))}
                </div>
              )}
              <label className={cn("flex items-start gap-2 rounded-xl border border-stone-200 p-3 text-sm", canShare === false && "opacity-60")}>
                <input type="checkbox" checked={share && canShare === true} disabled={canShare !== true} onChange={(e) => setShare(e.target.checked)} className="mt-0.5 h-4 w-4 accent-emerald-600" />
                <span><span className="font-semibold text-stone-900">Share this itinerary with other travelers</span><br /><span className="text-xs text-stone-500">It will appear in Explore Other Itineraries. Leave unticked to keep it private.</span></span>
              </label>
              {canShare === false && (
                <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">Customize this itinerary before sharing it with other travelers. You can still save it privately in My Saved Itineraries.</p>
              )}
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-2">
            {done ? (
              <>
                <Button variant="outline" className="rounded-xl" onClick={() => setOpen(false)}>Close</Button>
                <Button asChild className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"><Link href="/itinerary/saved">My Saved Itineraries</Link></Button>
              </>
            ) : (
              <>
                <Button variant="outline" className="rounded-xl" disabled={isPending} onClick={() => setOpen(false)}>Cancel</Button>
                <Button className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800" disabled={isPending || !name.trim()} onClick={save}>
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Itinerary"}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
