import type { Metadata } from "next"
import Image from "@/components/shared/safe-image"
import { notFound } from "next/navigation"
import { MapPin, ClipboardList } from "lucide-react"
import { resolveCheckInPlace, visitTypesFor } from "@/lib/services/visitor-logs.service"
import { PublicVisitorLogForm } from "@/components/features/qr/public-visitor-log-form"
import { prisma } from "@/lib/db/prisma"
import { resolveReviewPlace } from "@/lib/services/review-place.service"

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const place = await resolveCheckInPlace(slug)
  return {
    title: place ? `Visitor Check-in — ${place.name}` : "Visitor Check-in",
    description: "Log your group visit and contribute to Naawan's tourism data.",
  }
}

export default async function VisitPage({ params }: PageProps) {
  const { slug } = await params

  // A published tourist spot and/or accommodation — never dining (Revision Report v3 §10.1)
  const spot = await resolveCheckInPlace(slug)
  if (!spot) notFound()
  const visitTypes = visitTypesFor(spot)
  // #325: one QR — check in, then (optionally) rate and review what was checked in for
  const stay = !spot.spotId && spot.accommodationId
    ? await prisma.accommodation.findUnique({ where: { id: spot.accommodationId }, select: { reviewToken: true } })
    : null
  const reviewPlace = spot.spotId ? await resolveReviewPlace({ spotSlug: spot.slug }) : stay ? await resolveReviewPlace({ accommodationToken: stay.reviewToken }) : null
  const services = reviewPlace?.services ?? []
  const subtitle = visitTypes.length > 1 ? "Tourist Spot + Accommodation" : spot.spotId ? "Tourist Spot" : "Accommodation"

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Spot hero banner */}
      <div className="relative h-52 sm:h-64 overflow-hidden bg-stone-200">
        {spot.coverImage ? (
          <Image
            src={spot.coverImage}
            alt={spot.name}
            fill
            className="object-cover"
            priority
            sizes="100vw"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{ background: `linear-gradient(135deg, ${spot.color ?? "#059669"}cc, ${spot.color ?? "#0284C7"}88)` }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-5">
          {spot.category && (
            <span
              className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-white mb-2"
              style={{ backgroundColor: spot.color ?? "#059669" }}
            >
              {spot.category}
            </span>
          )}
          <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">{spot.name}</h1>
          <p className="text-white/80 text-sm mt-1 flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            {spot.barangay ? `${spot.barangay}, ` : ""}Naawan, Misamis Oriental
          </p>
        </div>
      </div>

      {/* Info bar */}
      <div className="bg-emerald-600 px-4 py-3">
        <div className="mx-auto max-w-lg flex items-center gap-2 text-white">
          <ClipboardList className="h-4 w-4 shrink-0" />
          <p className="text-sm font-medium">
            Visitor log — your data helps Naawan Tourism improve services and plan better facilities.
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="mx-auto max-w-lg px-4 py-6 pb-safe">
        <PublicVisitorLogForm slug={slug} placeName={spot.name} visitTypes={visitTypes} services={services} subtitle={subtitle} />

      </div>
    </div>
  )
}
