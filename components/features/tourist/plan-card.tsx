"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CalendarDays, Map, MapPin, Trash2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { deletePlanAction } from "@/app/account/actions"
import { cn } from "@/lib/utils"

export interface PlanCardData {
  id: string
  name: string
  status: "DRAFT" | "SAVED" | "COMPLETED"
  dates: string
  people: number
  cost: number
  edited: string
  cover: string | null
  places: string[]
}

const STATUS = {
  DRAFT: { label: "Draft", cls: "bg-amber-100 text-amber-800" },
  SAVED: { label: "Saved", cls: "bg-emerald-100 text-emerald-800" },
  COMPLETED: { label: "Completed", cls: "bg-sky-100 text-sky-800" },
} as const

/** A plan in My Plans or Travel History (#177). */
export function PlanCard({ plan }: { plan: PlanCardData }) {
  const router = useRouter()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const s = STATUS[plan.status]

  function remove() {
    startTransition(async () => {
      const r = await deletePlanAction(plan.id)
      if (!r.success) { setError(r.error); return }
      setConfirmOpen(false)
      router.refresh()
    })
  }

  return (
    <article aria-label={plan.name} className="flex flex-col gap-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden rounded-xl bg-emerald-50 sm:w-44">
        {plan.cover ? <Image src={plan.cover} alt="" fill sizes="176px" className="object-cover" /> : <Map className="absolute left-1/2 top-1/2 h-8 w-8 -translate-x-1/2 -translate-y-1/2 text-emerald-300" />}
      </div>
      <div className="min-w-0 flex-1">
        <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold", s.cls)}>{s.label}</span>
        <h3 className="mt-1 text-lg font-bold text-stone-900">{plan.name}</h3>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-stone-600">
          <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{plan.dates}</span>
          <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{plan.people} traveler{plan.people !== 1 ? "s" : ""}</span>
          <span>Est. ₱{Math.round(plan.cost).toLocaleString()}</span>
        </p>
        {plan.places.length > 0 && <p className="mt-1 flex items-start gap-1 text-sm text-stone-500"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" /><span className="line-clamp-2">{plan.places.join(" → ")}</span></p>}
        <p className="mt-1 text-xs text-stone-400">{plan.edited}</p>
      </div>
      <div className="flex shrink-0 gap-2 sm:flex-col">
        <Button asChild className="flex-1 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
          <Link href={`/itinerary?plan=${plan.id}`}>{plan.status === "DRAFT" ? "Continue Planning" : plan.status === "COMPLETED" ? "View Details" : "View Plan"}</Link>
        </Button>
        <Button variant="outline" className="rounded-xl text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setConfirmOpen(true)} aria-label={`Delete ${plan.name}`}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this plan?</DialogTitle>
            <DialogDescription>&ldquo;{plan.name}&rdquo; will be removed from your account. This can&apos;t be undone.</DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={isPending}>Cancel</Button>
            <Button onClick={remove} disabled={isPending} className="bg-red-600 text-white hover:bg-red-700">{isPending ? "Deleting…" : "Delete Plan"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  )
}
