"use client"

import { useTransition } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Eye, EyeOff, Trash2, MapPin, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { setOfferingActiveAction, removeOfferingAction } from "@/app/admin/(protected)/activities/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"

export interface AdminOffering {
  id: string
  isActive: boolean
  photoUrl: string | null
  description: string | null
  spot: { name: string; slug: string; address: string | null }
}

/** Where this official activity is offered. Managers add offerings; the admin can hide or remove them. */
export function ActivityOfferingsAdmin({ activityId, offerings }: { activityId: string; offerings: AdminOffering[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const run = (fn: () => Promise<unknown>) => startTransition(async () => { await fn(); router.refresh() })

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
      <div>
        <h2 className="font-semibold text-stone-900">Offered At ({offerings.length})</h2>
        <p className="text-xs text-stone-500">Destinations add this activity from their manager panel with their own photo and description.</p>
      </div>
      {offerings.length === 0 ? (
        <p className="text-sm text-stone-400">No destination offers this activity yet.</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {offerings.map((o) => (
            <li key={o.id} className="flex items-center gap-3 py-3">
              <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-stone-100">
                {o.photoUrl && <Image src={o.photoUrl} alt={o.spot.name} fill sizes="64px" className="object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <Link href={`/destinations/${o.spot.slug}`} target="_blank" className="text-sm font-medium text-stone-900 hover:underline">{o.spot.name}</Link>
                {o.spot.address && <p className="flex items-center gap-1 text-xs text-stone-500"><MapPin className="h-3 w-3" />{o.spot.address}</p>}
                {o.description && <p className="text-xs text-stone-600 line-clamp-1">{o.description}</p>}
              </div>
              <Badge variant="outline" className={`rounded-full text-xs ${o.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-stone-50 text-stone-500"}`}>
                {o.isActive ? "Active" : "Inactive"}
              </Badge>
              <Button size="icon" variant="ghost" className="h-8 w-8" disabled={isPending} aria-label={o.isActive ? `Hide at ${o.spot.name}` : `Show at ${o.spot.name}`}
                onClick={() => run(() => setOfferingActiveAction(activityId, o.id, !o.isActive))}>
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : o.isActive ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </Button>
              <Button size="icon" variant="ghost" className="h-8 w-8 text-red-600 hover:bg-red-50" disabled={isPending} aria-label={`Remove from ${o.spot.name}`}
                onClick={async () => { if (await confirm({ title: `Remove this activity from ${o.spot.name}?`, confirmLabel: "Remove", tone: "danger" })) run(() => removeOfferingAction(activityId, o.id)) }}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
