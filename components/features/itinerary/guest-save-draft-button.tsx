"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { BookmarkPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { PlanSnapshot } from "@/lib/services/tourist-plans.service"
import { keepPendingPlan, RESUME_PATH } from "./pending-plan"

/**
 * Save Draft / Save Itinerary for a guest (#211): asks them to create an account or sign in. The plan is
 * kept in this browser meanwhile and saved to My Plans as soon as they're back, without losing anything.
 */
export function GuestSaveDraftButton({ finalized, defaultName, getSnapshot }: { finalized: boolean; defaultName: string; getSnapshot: () => PlanSnapshot | null }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const go = (to: "sign-in" | "sign-up") => {
    const snapshot = getSnapshot()
    if (snapshot) keepPendingPlan({ snapshot, name: defaultName, finalized })
    router.push(`/account/${to}?callbackUrl=${encodeURIComponent(RESUME_PATH)}`)
  }
  return (
    <>
      <Button size="sm" className="gap-2 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => setOpen(true)}>
        <BookmarkPlus className="h-4 w-4" />{finalized ? "Save Itinerary" : "Save Draft"}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Save your itinerary</DialogTitle>
            <DialogDescription>Want to save your itinerary for later? Create an account or sign in to save and access your travel plans anytime.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-col sm:gap-2">
            <Button className="w-full rounded-xl bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => go("sign-up")}>Create Account</Button>
            <Button variant="outline" className="w-full rounded-xl border-emerald-700 text-emerald-800" onClick={() => go("sign-in")}>Sign In</Button>
            <Button variant="ghost" className="w-full rounded-xl" onClick={() => setOpen(false)}>Maybe Later</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
