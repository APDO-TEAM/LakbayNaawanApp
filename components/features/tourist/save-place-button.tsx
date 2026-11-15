"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Heart } from "lucide-react"
import { setSavedPlaceAction } from "@/app/account/actions"
import { cn } from "@/lib/utils"

/** Saved Places heart (#177): saves or removes a tourist spot from the tourist's Saved Places. */
export function SavePlaceButton({ spotId, spotName, saved: initial, variant = "icon" }: { spotId: string; spotName: string; saved: boolean; variant?: "icon" | "button" }) {
  const router = useRouter()
  const [saved, setSaved] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function toggle(e: React.MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    setError(null)
    const next = !saved
    setSaved(next) // shown at once; undone if it fails
    startTransition(async () => {
      const r = await setSavedPlaceAction(spotId, next)
      if (!r.success) { setSaved(!next); setError(r.error); return }
      setSaved(r.data.saved)
      router.refresh() // Saved Places and the Dashboard count follow at once
    })
  }

  const label = saved ? `Remove ${spotName} from Saved Places` : `Save ${spotName} to Saved Places`
  return (
    <span className="inline-flex flex-col items-end">
      {variant === "icon" ? (
        <button type="button" onClick={toggle} disabled={isPending} aria-pressed={saved} aria-label={label} title={label}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-white/95 shadow-md transition hover:scale-105">
          <Heart className={cn("h-5 w-5", saved ? "fill-red-500 text-red-500" : "text-stone-600")} />
        </button>
      ) : (
        <button type="button" onClick={toggle} disabled={isPending} aria-pressed={saved}
          className={cn("inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors",
            saved ? "border-red-200 bg-red-50 text-red-700 hover:bg-red-100" : "border-stone-200 bg-white text-stone-800 hover:border-emerald-300 hover:text-emerald-800")}>
          <Heart className={cn("h-4 w-4", saved && "fill-red-500 text-red-500")} />{saved ? "Saved to Saved Places" : "Save to Saved Places"}
        </button>
      )}
      {error && <span role="alert" className="mt-1 rounded bg-white px-2 py-0.5 text-xs text-red-600 shadow">{error}</span>}
    </span>
  )
}
