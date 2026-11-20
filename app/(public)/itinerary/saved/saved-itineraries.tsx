"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import Image from "next/image"
import { Bookmark, CalendarDays, Copy, Loader2, MapPin, Trash2, Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { savedItinerariesAction } from "../actions"
import type { VisitorPlanSummary } from "@/lib/services/visitor-plans.service"
import { forgetSavedItinerary, importSavedKeys, readSavedItineraries, recoveryLink } from "@/components/features/itinerary/saved-itineraries-store"

/**
 * My Saved Itineraries without an account (#241, #242 §10): the itineraries this browser saved, and a
 * private recovery link that opens the same list on another device. Nothing here is public.
 */
export function SavedItineraries({ importKeys }: { importKeys: string[] }) {
  const [plans, setPlans] = useState<VisitorPlanSummary[] | null>(null)
  const [link, setLink] = useState("")
  const [copied, setCopied] = useState(false)
  const [imported, setImported] = useState(0)

  useEffect(() => {
    const added = importKeys.length ? importSavedKeys(importKeys) : 0
    const list = readSavedItineraries()
    savedItinerariesAction(list.map((e) => e.key)).then((r) => {
      setImported(added)
      setPlans(r.success ? r.data : [])
      setLink(list.length ? recoveryLink(window.location.origin, list) : "")
    })
  }, [importKeys])

  function remove(key: string) {
    forgetSavedItinerary(key)
    setPlans((p) => p?.filter((x) => x.shareToken !== key) ?? null)
    const list = readSavedItineraries()
    setLink(list.length ? recoveryLink(window.location.origin, list) : "")
  }

  if (!plans) return <div className="flex justify-center py-16"><Loader2 aria-label="Loading saved itineraries" className="h-6 w-6 animate-spin text-stone-400" /></div>

  return (
    <div className="space-y-5">
      {imported > 0 && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{imported} saved itinerar{imported === 1 ? "y was" : "ies were"} added to this device.</p>}
      {plans.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center">
          <Bookmark className="mx-auto h-8 w-8 text-stone-300" />
          <p className="mt-2 font-semibold text-stone-800">No saved itineraries on this device yet</p>
          <p className="text-sm text-stone-500">Finalize an itinerary and choose Save Itinerary. No account is needed.</p>
          <Button asChild className="mt-4 rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"><Link href="/itinerary">Plan My Itinerary</Link></Button>
        </div>
      ) : (
        <ul aria-label="Saved itineraries" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => {
            const cover = p.stops.find((s) => s.spot.coverImage)?.spot.coverImage
            const places = new Set(p.stops.map((s) => s.spot.slug)).size
            return (
              <li key={p.shareToken} aria-label={p.name} className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
                <div className="relative h-32 bg-emerald-50">{cover && <Image src={cover} alt="" fill sizes="(min-width:1024px) 33vw, 100vw" className="object-cover" />}</div>
                <div className="space-y-2 p-4">
                  <h2 className="font-bold text-stone-900">{p.name}</h2>
                  <p className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-stone-600">
                    <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{p.numberOfDays} day{p.numberOfDays === 1 ? "" : "s"}</span>
                    <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{p.groupSize} traveler{p.groupSize === 1 ? "" : "s"}</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{places} destination{places === 1 ? "" : "s"}</span>
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <Button asChild size="sm" className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800"><Link href={`/itinerary?saved=${p.shareToken}`}>View Itinerary</Link></Button>
                    <button type="button" onClick={() => remove(p.shareToken)} aria-label={`Remove ${p.name} from this device`} className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {link && (
        <section aria-label="Recovery link" className="rounded-2xl border border-stone-200 bg-white p-4 text-sm">
          <h2 className="font-semibold text-stone-900">Open these on another device</h2>
          <p className="text-stone-500">Keep this private link. Opening it on another phone or computer adds these saved itineraries there.</p>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input readOnly value={link} aria-label="Private recovery link" className="h-10 flex-1 rounded-xl border border-stone-200 bg-stone-50 px-3 font-mono text-xs" />
            <Button type="button" variant="outline" className="rounded-xl" onClick={() => { navigator.clipboard?.writeText(link).then(() => setCopied(true)).catch(() => {}) }}>
              <Copy className="mr-1.5 h-4 w-4" />{copied ? "Copied" : "Copy Link"}
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
