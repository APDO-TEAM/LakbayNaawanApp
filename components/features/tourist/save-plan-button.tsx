"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { BookmarkPlus, CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { savePlanAction } from "@/app/account/actions"
import type { PlanSnapshot } from "@/lib/services/tourist-plans.service"

/** Save to My Plans (#177): a draft to keep editing, or a saved plan; saving again updates the same plan. */
export function SavePlanButton({ planId, defaultName, getSnapshot, finalized, onSaved }: {
  planId: string | null
  defaultName: string
  getSnapshot: () => PlanSnapshot | null
  finalized: boolean
  onSaved: (id: string, name: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState(defaultName)
  const [error, setError] = useState<string | null>(null)
  const [savedAs, setSavedAs] = useState<"DRAFT" | "SAVED" | null>(null)
  const [isPending, startTransition] = useTransition()

  function save(planStatus: "DRAFT" | "SAVED") {
    const snapshot = getSnapshot()
    if (!snapshot) return
    setError(null)
    startTransition(async () => {
      const r = await savePlanAction({ id: planId ?? undefined, name, planStatus, snapshot })
      if (!r.success) { setError(r.error); return }
      onSaved(r.data.id, name)
      setSavedAs(planStatus)
    })
  }

  return (
    <>
      <Button size="sm" className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => { setSavedAs(null); setError(null); setOpen(true) }}>
        <BookmarkPlus className="h-4 w-4" />{planId ? "Update My Plan" : "Save to My Plans"}
      </Button>
      <Dialog open={open} onOpenChange={(o) => { if (!isPending) setOpen(o) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{savedAs ? "Saved to My Plans" : planId ? "Update this plan" : "Save to My Plans"}</DialogTitle>
            <DialogDescription>
              {savedAs
                ? savedAs === "DRAFT" ? "Your draft is in My Plans. Continue planning any time." : "Your plan is in My Plans."
                : "Keep it as a draft to continue later, or save it as your plan."}
            </DialogDescription>
          </DialogHeader>
          {savedAs ? (
            <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" />{name}</p>
          ) : (
            <div className="space-y-1.5">
              <Label htmlFor="planName">Plan name</Label>
              <Input id="planName" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-2">
            {savedAs ? (
              <>
                <Button variant="outline" className="rounded-xl" onClick={() => setOpen(false)}>Keep Planning</Button>
                <Button asChild className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"><Link href="/account/plans">Go to My Plans</Link></Button>
              </>
            ) : (
              <>
                <Button variant="outline" className="rounded-xl" disabled={isPending || !name.trim()} onClick={() => save("DRAFT")}>Save as Draft</Button>
                <Button className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800" disabled={isPending || !name.trim() || !finalized}
                  title={finalized ? undefined : "Finalize the itinerary first to save it as your plan"} onClick={() => save("SAVED")}>
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Plan"}
                </Button>
              </>
            )}
          </DialogFooter>
          {!savedAs && !finalized && <p className="text-xs text-stone-500">Finalize the itinerary to save it as your plan. Drafts can be saved any time.</p>}
        </DialogContent>
      </Dialog>
    </>
  )
}
