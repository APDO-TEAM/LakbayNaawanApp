"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog"
import { ActivityIcon } from "@/components/shared/activity-icon"

export interface PublicOffering {
  id: string
  photoUrl: string | null
  description: string | null
  activity: { name: string; slug: string; icon: string | null; coverImage: string | null; description: string | null }
}

/** Destination page "Activities Offered" (Revision Report §17.7): cards that open an Activity Details panel. */
export function ActivitiesOffered({ spotName, offerings }: { spotName: string; offerings: PublicOffering[] }) {
  const [open, setOpen] = useState<PublicOffering | null>(null)
  if (offerings.length === 0) return null

  return (
    <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
      <h2 className="text-base font-semibold text-stone-900 mb-4">Activities Offered</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {offerings.map((o) => {
          const photo = o.photoUrl ?? o.activity.coverImage
          return (
            <button key={o.id} type="button" onClick={() => setOpen(o)} aria-label={`${o.activity.name} details`}
              className="group overflow-hidden rounded-xl border border-stone-200 text-left hover:border-emerald-300 hover:shadow-sm transition-all">
              <div className="relative aspect-[4/3] bg-emerald-50">
                {photo ? <Image src={photo} alt="" fill sizes="200px" className="object-cover" />
                  : <div className="flex h-full items-center justify-center"><ActivityIcon icon={o.activity.icon} className="h-8 w-8 text-emerald-300" /></div>}
              </div>
              <p className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-stone-800"><ActivityIcon icon={o.activity.icon} className="h-4 w-4 text-emerald-600" />{o.activity.name}</p>
            </button>
          )
        })}
      </div>

      <Dialog open={!!open} onOpenChange={(v) => { if (!v) setOpen(null) }}>
        {open && (
          <DialogContent className="max-w-lg p-0 overflow-hidden">
            {(open.photoUrl ?? open.activity.coverImage) && (
              <div className="relative h-52 w-full bg-stone-100">
                <Image src={(open.photoUrl ?? open.activity.coverImage)!} alt={`${open.activity.name} at ${spotName}`} fill sizes="512px" className="object-cover" />
              </div>
            )}
            <div className="space-y-3 p-5">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2"><ActivityIcon icon={open.activity.icon} className="h-5 w-5 text-emerald-600" />{open.activity.name}</DialogTitle>
                <DialogDescription>at {spotName}</DialogDescription>
              </DialogHeader>
              <p className="text-sm text-stone-600 whitespace-pre-line">{open.description || open.activity.description || "Ask the staff for details."}</p>
              <Link href={`/activities/${open.activity.slug}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-700 hover:underline">
                View other tourist spots offering {open.activity.name} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
