"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { Users, Star, QrCode, ExternalLink, Loader2, MapPin } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { generateQRDataURL } from "@/lib/services/qr-code.service"

interface DemoSpot {
  id: string
  name: string
  slug: string
  coverImage: string | null
  rating: number
  reviewCount: number
  visitCount: number
  category: { name: string; color: string } | null
}

export function QRDemoCard({ spot }: { spot: DemoSpot }) {
  const [visitQR, setVisitQR] = useState<string | null>(null)
  const [reviewQR, setReviewQR] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      generateQRDataURL(spot.slug, "visitor-log"),
      generateQRDataURL(spot.slug, "feedback"),
    ]).then(([v, r]) => {
      setVisitQR(v)
      setReviewQR(r)
      setLoading(false)
    })
  }, [spot.slug])

  return (
    <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden hover:shadow-sm transition-shadow">
      <div className="flex items-center gap-4 p-4 border-b border-stone-100">
        {/* Spot thumbnail */}
        <div className="relative h-12 w-16 shrink-0 rounded-lg overflow-hidden bg-stone-100">
          {spot.coverImage ? (
            <Image src={spot.coverImage} alt={spot.name} fill className="object-cover" sizes="64px" />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center"
              style={{ backgroundColor: (spot.category?.color ?? "#10b981") + "22" }}>
              <MapPin className="h-5 w-5 opacity-30" style={{ color: spot.category?.color ?? "#10b981" }} />
            </div>
          )}
        </div>

        {/* Spot info */}
        <div className="flex-1 min-w-0">
          <p className="font-bold text-stone-900 text-sm truncate">{spot.name}</p>
          <div className="flex items-center gap-2 mt-0.5">
            {spot.category && (
              <span className="text-[10px] rounded-full px-2 py-0.5 font-semibold text-white"
                style={{ backgroundColor: spot.category.color }}>
                {spot.category.name}
              </span>
            )}
            {spot.rating > 0 && (
              <span className="text-xs text-stone-500 flex items-center gap-0.5">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                {spot.rating.toFixed(1)} ({spot.reviewCount})
              </span>
            )}
            <span className="text-xs text-stone-400">{spot.visitCount.toLocaleString()} visits</span>
          </div>
        </div>
      </div>

      {/* QR codes */}
      <div className="grid grid-cols-2 divide-x divide-stone-100">
        {/* Visitor Log QR */}
        <div className="p-4 flex flex-col items-center">
          <div className="flex items-center gap-1.5 mb-3">
            <div className="h-2 w-2 rounded-full bg-emerald-500" />
            <span className="text-xs font-semibold text-stone-700">Visitor Log</span>
          </div>
          {loading ? (
            <div className="h-24 w-24 flex items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-stone-300" />
            </div>
          ) : visitQR ? (
            <Image src={visitQR} alt={`Check-in QR for ${spot.name}`} width={96} height={96} unoptimized className="rounded-lg border border-stone-100" />
          ) : null}
          <Link
            href={`/visit/${spot.slug}`}
            target="_blank"
            className="mt-2 flex items-center gap-1 text-[10px] font-medium text-emerald-600 hover:underline"
          >
            /visit/{spot.slug} <ExternalLink className="h-2.5 w-2.5" />
          </Link>
        </div>

        {/* Feedback QR */}
        <div className="p-4 flex flex-col items-center">
          <div className="flex items-center gap-1.5 mb-3">
            <div className="h-2 w-2 rounded-full bg-sky-500" />
            <span className="text-xs font-semibold text-stone-700">Feedback</span>
          </div>
          {loading ? (
            <div className="h-24 w-24 flex items-center justify-center">
              <Loader2 className="h-5 w-5 animate-spin text-stone-300" />
            </div>
          ) : reviewQR ? (
            <Image src={reviewQR} alt={`Review QR for ${spot.name}`} width={96} height={96} unoptimized className="rounded-lg border border-stone-100" />
          ) : null}
          <Link
            href={`/review/${spot.slug}`}
            target="_blank"
            className="mt-2 flex items-center gap-1 text-[10px] font-medium text-sky-600 hover:underline"
          >
            /review/{spot.slug} <ExternalLink className="h-2.5 w-2.5" />
          </Link>
        </div>
      </div>
    </div>
  )
}
