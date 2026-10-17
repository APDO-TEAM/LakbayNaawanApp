import Image from "next/image"
import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { ActivityIcon } from "@/components/shared/activity-icon"

export interface PublicOffering {
  id: string
  photoUrl: string | null
  description: string | null
  activity: { name: string; slug: string; icon: string | null; coverImage: string | null; description: string | null }
}

/**
 * Destination page "Activities Offered": each card opens the full
 * "<Activity> at <Spot>" page (Revision Report v2 §5.3) instead of a popup.
 */
export function ActivitiesOffered({ spotName, spotSlug, offerings }: { spotName: string; spotSlug: string; offerings: PublicOffering[] }) {
  if (offerings.length === 0) return null
  return (
    <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
      <h2 className="text-base font-semibold text-stone-900 mb-4">Activities Offered</h2>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {offerings.map((o) => {
          const photo = o.photoUrl ?? o.activity.coverImage
          return (
            <Link key={o.id} href={`/activities/${o.activity.slug}/${spotSlug}`} aria-label={`${o.activity.name} at ${spotName}`}
              className="group overflow-hidden rounded-xl border border-stone-200 hover:border-emerald-300 hover:shadow-sm transition-all">
              <div className="relative aspect-[4/3] bg-emerald-50">
                {photo ? <Image src={photo} alt="" fill sizes="200px" className="object-cover" />
                  : <div className="flex h-full items-center justify-center"><ActivityIcon icon={o.activity.icon} className="h-8 w-8 text-emerald-300" /></div>}
              </div>
              <div className="px-3 py-2">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-stone-800"><ActivityIcon icon={o.activity.icon} className="h-4 w-4 text-emerald-600" />{o.activity.name}</p>
                {o.description && <p className="text-xs text-stone-500 line-clamp-2 mt-0.5">{o.description}</p>}
                <span className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">View Details <ArrowRight className="h-3 w-3" /></span>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
