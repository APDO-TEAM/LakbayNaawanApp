import Link from "next/link"
import Image from "next/image"
import { Star, MapPin, BadgeCheck } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import type { TouristSpotCard } from "@/types"

interface DestinationCardProps {
  spot: TouristSpotCard
  className?: string
}

export function DestinationCard({ spot, className }: DestinationCardProps) {
  return (
    <article
      className={cn(
        "group rounded-2xl overflow-hidden border border-stone-200 bg-white shadow-sm hover:shadow-md transition-all duration-200",
        className
      )}
    >
      <Link href={`/destinations/${spot.slug}`} className="block">
        <div className="relative aspect-[4/3] overflow-hidden bg-stone-200">
          {spot.coverImage ? (
            <Image
              src={spot.coverImage}
              alt={spot.name}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
            />
          ) : (
            <div
              className="absolute inset-0 flex items-center justify-center"
              style={{
                background: `linear-gradient(135deg, ${spot.category?.color ?? "#10b981"}22, ${spot.category?.color ?? "#10b981"}44)`,
              }}
            >
              <MapPin
                className="h-12 w-12 opacity-30"
                style={{ color: spot.category?.color ?? "#10b981" }}
              />
            </div>
          )}

          {spot.category && (
            <div className="absolute top-3 left-3">
              <span
                className="inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold text-white shadow-sm"
                style={{ backgroundColor: spot.category.color }}
              >
                {spot.category.name}
              </span>
            </div>
          )}

          <div className="absolute top-3 right-3">
            {spot.entryFee === null || spot.entryFee === 0 ? (
              <Badge className="bg-emerald-600 text-white border-0 text-xs">
                Free
              </Badge>
            ) : (
              <Badge className="bg-white/90 text-stone-800 border-0 text-xs font-semibold">
                ₱{spot.entryFee}
              </Badge>
            )}
          </div>
        </div>

        <div className="p-5">
          <h3 className="font-bold text-stone-900 text-lg leading-tight mb-1.5 flex items-center gap-1.5">
            {spot.name}
            {spot.isCertified && (
              <BadgeCheck className="h-4 w-4 text-emerald-600 shrink-0" aria-label="Certified Tourism of Naawan" />
            )}
          </h3>
          <p className="text-sm sm:text-base text-stone-500 line-clamp-2 mb-4">
            {spot.shortDesc}
          </p>
          <div className="flex items-center justify-between text-sm text-stone-500">
            <div className="flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span className="font-semibold text-stone-700">{spot.rating.toFixed(1)}</span>
              <span>({spot.reviewCount})</span>
            </div>
            <div className="flex items-center gap-1.5 truncate ml-2">
              <MapPin className="h-4 w-4 shrink-0" />
              <span className="truncate">{spot.barangay ?? spot.address}</span>
            </div>
          </div>
        </div>
      </Link>
    </article>
  )
}
