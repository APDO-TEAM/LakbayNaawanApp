import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { MapPin, Star, AlertCircle } from "lucide-react"
import { prisma } from "@/lib/db/prisma"
import { PublicFeedbackForm } from "@/components/features/qr/public-feedback-form"
import { Button } from "@/components/ui/button"

export const metadata: Metadata = {
  title: "Leave Feedback",
  description: "Share your experience visiting a Naawan tourist destination.",
}

interface PageProps {
  searchParams: Promise<{ spot?: string }>
}

export default async function FeedbackPage({ searchParams }: PageProps) {
  const params = await searchParams
  const spotId = params.spot

  if (!spotId) {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-8 text-center max-w-md w-full">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-stone-100 mx-auto mb-4">
            <Star className="h-7 w-7 text-stone-400" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mb-2">Leave Feedback</h1>
          <p className="text-stone-600 text-base">
            Scan the QR code at the tourist spot to leave feedback. This page requires a valid spot ID.
          </p>
          <Button asChild className="mt-6 rounded-xl" variant="outline">
            <Link href="/destinations">Browse Destinations</Link>
          </Button>
        </div>
      </div>
    )
  }

  const spot = await prisma.touristSpot.findUnique({
    where: { id: spotId },
    select: {
      id: true,
      name: true,
      slug: true,
      shortDesc: true,
      coverImage: true,
      status: true,
      barangay: true,
      category: { select: { name: true, color: true } },
    },
  })

  if (!spot || spot.status !== "PUBLISHED") {
    return (
      <div className="min-h-screen bg-stone-50 flex items-center justify-center px-4 py-12">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-8 text-center max-w-md w-full">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 mx-auto mb-4">
            <AlertCircle className="h-7 w-7 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mb-2">Destination Unavailable</h1>
          <p className="text-stone-600 text-base">This spot is no longer accepting feedback.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-stone-50 pb-safe">
      {/* Spot Header */}
      <div className="relative h-48 sm:h-64 overflow-hidden bg-stone-200">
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
            style={{
              background: `linear-gradient(135deg, ${spot.category?.color ?? "#0284C7"}cc, ${spot.category?.color ?? "#059669"}88)`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-5">
          {spot.category && (
            <span
              className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold text-white mb-2"
              style={{ backgroundColor: spot.category.color }}
            >
              {spot.category.name}
            </span>
          )}
          <h1 className="text-3xl font-bold text-white">{spot.name}</h1>
          <div className="flex items-center gap-1.5 text-white/90 text-base mt-1">
            <MapPin className="h-3.5 w-3.5" />
            {spot.barangay ? `${spot.barangay}, ` : ""}Naawan, Misamis Oriental
          </div>
        </div>
      </div>

      {/* Form */}
      <div className="mx-auto max-w-lg px-4 py-8">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm p-6">
          <div className="flex items-center gap-2 mb-1">
            <Star className="h-5 w-5 text-amber-500" />
            <h2 className="text-xl font-bold text-stone-900">Rate Your Experience</h2>
          </div>
          <p className="text-base text-stone-600 mb-6">
            Your feedback helps improve {spot.name} for future visitors.
          </p>
          <PublicFeedbackForm spotId={spot.id} spotName={spot.name} spotSlug={spot.slug} />
        </div>
      </div>
    </div>
  )
}
