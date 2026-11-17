"use client"

import Link from "next/link"
import { Compass } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"

// Guest one-free-plan (#162 §11): shown when a guest who already made their free itinerary tries to
// create another one. Closing it keeps the current itinerary on screen.
export function AnotherPlanPrompt({ open, onClose }: { open: boolean; onClose: () => void }) {
  const back = encodeURIComponent("/itinerary")
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><Compass className="h-7 w-7" /></span>
        <DialogTitle className="text-center text-xl font-bold text-stone-900">Ready for Another Adventure?</DialogTitle>
        <DialogDescription className="text-center text-sm text-stone-600">
          You&apos;ve already created your free itinerary! Sign in or create an account to generate another travel plan and continue exploring Naawan.
        </DialogDescription>
        <div className="grid gap-2 pt-2">
          <Link href={`/account/sign-in?callbackUrl=${back}`} className="rounded-xl bg-emerald-700 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-800">Sign In</Link>
          <Link href="/account/sign-up" className="rounded-xl border-2 border-emerald-700 px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50">Create an Account</Link>
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-stone-600 hover:bg-stone-100">Not Now — Back to My Itinerary</button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
