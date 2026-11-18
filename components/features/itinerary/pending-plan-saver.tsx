"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { savePlanAction } from "@/app/account/actions"
import { takePendingPlan } from "./pending-plan"

/** Back from signing in (#211): saves the kept itinerary to My Plans, then opens it where it was. */
export function PendingPlanSaver() {
  const router = useRouter()
  const started = useRef(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    if (started.current) return
    started.current = true
    const pending = takePendingPlan()
    if (!pending) { router.replace("/itinerary"); return }
    savePlanAction({ name: pending.name || "My Naawan Trip", planStatus: pending.finalized ? "SAVED" : "DRAFT", snapshot: pending.snapshot }).then((r) => {
      if (r.success) router.replace(`/itinerary?plan=${r.data.id}&saved=1`)
      else setError(r.error)
    })
  }, [router])
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 text-center">
      {error
        ? <p role="alert" className="max-w-md rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
        : <><Loader2 className="h-8 w-8 animate-spin text-emerald-600" /><p className="text-stone-700">Saving your itinerary to My Plans…</p></>}
    </div>
  )
}
