import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { MapPin, QrCode, Users, ClipboardList } from "lucide-react"
import { resolveCheckInPlace, visitTypesFor } from "@/lib/services/visitor-logs.service"
import { PublicVisitorLogForm } from "@/components/features/qr/public-visitor-log-form"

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
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="bg-emerald-50 border-b border-emerald-100 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100">
                <Users className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="font-bold text-stone-900 text-base">Visitor Check-in <span className="font-semibold text-emerald-700">({subtitle})</span></p>
                <p className="text-xs text-stone-500">Fill in your group details below</p>
              </div>
            </div>
          </div>
          <div className="p-5">
            <PublicVisitorLogForm slug={slug} placeName={spot.name} visitTypes={visitTypes} reviewHref={spot.spotId ? `/review/${spot.slug}` : undefined} />
          </div>
        </div>

        {/* Link to feedback */}
        {spot.spotId && (
          <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 flex items-start gap-3">
            <QrCode className="h-4 w-4 text-sky-600 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-sky-800">Want to leave a review?</p>
              <p className="text-xs text-sky-600 mt-0.5">
                After your visit, share your experience to help future travelers.{" "}
                <Link href={`/review/${spot.slug}`} className="font-bold underline">
                  Leave a review →
                </Link>
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
