import Link from "next/link"
import Image from "@/components/shared/safe-image"
import { Star, MapPin } from "lucide-react"
import { cn } from "@/lib/utils"
import type { TouristSpotCard } from "@/types"

interface DestinationCardProps {
  spot: TouristSpotCard
  className?: string
  /** "list" lays the card out horizontally (Destinations page List view). */
  layout?: "grid" | "list"
  /** Where the card opens; the Tourist Account opens its own details page (#177). */
  href?: string
}

/**
 * Destination card — photo, category, rating, location, short description. The whole
 * card opens the destination; no View Details button, arrow or review count (Revision Report v4 §2).
 */
export function DestinationCard({ spot, className, layout = "grid", href }: DestinationCardProps) {
  const list = layout === "list"
  return (
    <article
      aria-label={spot.name}
      className={cn(
        "group rounded-2xl overflow-hidden border border-stone-200 bg-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200",
        className
      )}
    >
      <Link href={href ?? `/destinations/${spot.slug}`} className={cn("flex h-full", list ? "flex-col sm:flex-row" : "flex-col")}>
        <div className={cn("relative overflow-hidden bg-stone-200 shrink-0", list ? "aspect-[4/3] sm:aspect-auto sm:w-72" : "aspect-[16/10]")}>
          {spot.coverImage ? (
            <Image
              src={spot.coverImage}
              alt={spot.name}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            />
          ) : (
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${spot.category?.color ?? "#10b981"}22, ${spot.category?.color ?? "#10b981"}44)`,
              }}
            >
              <MapPin className="h-12 w-12 opacity-30" style={{ color: spot.category?.color ?? "#10b981" }} />
            </div>
          )}

          {spot.category && (
            <span
              className="absolute top-3 left-3 inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-white shadow-sm"
              style={{ backgroundColor: spot.category.color }}
            >
              {spot.category.name}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4">
          <h3 className="font-bold text-stone-900 text-base leading-tight flex items-center gap-1.5">
            {spot.name}
          </h3>
          <div className="mt-1.5 flex items-center gap-3 text-sm text-stone-500">
            <span className="flex items-center gap-1">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-amber-600">{spot.rating.toFixed(1)}</span>
            </span>
            <span className="flex min-w-0 items-center gap-1">
              <MapPin className="h-4 w-4 shrink-0" />
              <span className="truncate">{spot.barangay ?? spot.address}</span>
            </span>
          </div>
          <p className="mt-2 text-sm text-stone-500 line-clamp-3">{spot.shortDesc}</p>
        </div>
      </Link>
    </article>
  )
}
