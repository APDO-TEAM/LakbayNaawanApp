import type { Metadata } from "next"
import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { MapPin, Star, MessageSquare } from "lucide-react"
import { prisma } from "@/lib/db/prisma"
import { PublicFeedbackForm } from "@/components/features/qr/public-feedback-form"

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const spot = await prisma.touristSpot.findUnique({
    where: { slug },
    select: { name: true },
  })
  return {
    title: spot ? `Leave a Review — ${spot.name}` : "Leave a Review",
    description: "Rate your experience and help improve Naawan tourism.",
  }
}

export default async function ReviewPage({ params }: PageProps) {
  const { slug } = await params

  const spot = await prisma.touristSpot.findUnique({
    where: { slug },
    select: {
      id: true,
      name: true,
      slug: true,
      shortDesc: true,
      coverImage: true,
      status: true,
      barangay: true,
      rating: true,
      reviewCount: true,
      category: { select: { name: true, color: true } },
    },
  })

  if (!spot || spot.status !== "PUBLISHED") notFound()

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
            style={{ background: `linear-gradient(135deg, ${spot.category?.color ?? "#0284C7"}cc, ${spot.category?.color ?? "#059669"}88)` }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-5">
          {spot.category && (
            <span
              className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-white mb-2"
              style={{ backgroundColor: spot.category.color }}
            >
              {spot.category.name}
            </span>
          )}
          <h1 className="text-2xl sm:text-3xl font-bold text-white leading-tight">{spot.name}</h1>
          <div className="flex items-center gap-3 mt-1">
            <p className="text-white/80 text-sm flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              {spot.barangay ? `${spot.barangay}, ` : ""}Naawan
            </p>
            {spot.reviewCount > 0 && (
              <span className="flex items-center gap-1 text-amber-300 text-sm">
                <Star className="h-3.5 w-3.5 fill-current" />
                {spot.rating.toFixed(1)} ({spot.reviewCount} reviews)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Info bar */}
      <div className="bg-sky-600 px-4 py-3">
        <div className="mx-auto max-w-lg flex items-center gap-2 text-white">
          <Star className="h-4 w-4 shrink-0" />
          <p className="text-sm font-medium">
            Your review helps the Naawan Tourism Office improve this destination for future visitors.
          </p>
        </div>
      </div>

      {/* Form */}
      <div className="mx-auto max-w-lg px-4 py-6 pb-safe">
        <div className="bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden">
          <div className="bg-sky-50 border-b border-sky-100 px-5 py-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-100">
                <MessageSquare className="h-5 w-5 text-sky-600" />
              </div>
              <div>
                <p className="font-bold text-stone-900 text-base">Rate Your Experience</p>
                <p className="text-xs text-stone-500">How was your visit to {spot.name}?</p>
              </div>
            </div>
          </div>
          <div className="p-5">
            <PublicFeedbackForm spotId={spot.id} spotName={spot.name} spotSlug={spot.slug} />
          </div>
        </div>

        {/* Link to check-in */}
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 flex items-start gap-3">
          <MapPin className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-emerald-800">Haven&apos;t logged your visit yet?</p>
            <p className="text-xs text-emerald-600 mt-0.5">
              <Link href={`/visit/${spot.slug}`} className="font-bold underline">
                Log your group visit →
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
