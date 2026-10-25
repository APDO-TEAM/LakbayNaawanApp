import type { Metadata } from "next"
import { formatTime12h } from "@/lib/utils/time"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import {
  UtensilsCrossed,
  MapPin,
  Globe,
  Phone,
  Clock,
  Timer,
  Star,
  ArrowLeft,
  Banknote,
  ThumbsUp,
  ThumbsDown,
  Minus,
} from "lucide-react"
import { getDiningBySlug } from "@/lib/services/dining.service"
import { getDiningFeedback } from "@/lib/services/dining-feedback.service"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { formatCurrency } from "@/lib/utils/format"
import type { DiningCategory } from "@prisma/client"

type DiningDetail = NonNullable<Awaited<ReturnType<typeof getDiningBySlug>>>
type DiningImageItem = DiningDetail["images"][number]
type DiningTagItem = DiningDetail["tags"][number]
type DiningSpotItem = DiningDetail["spots"][number]
type DiningFeedbackItem = Awaited<ReturnType<typeof getDiningFeedback>>["feedback"][number]

const MEAL_LABELS: Record<DiningCategory, string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
}

interface DiningDetailPageProps {
  params: Promise<{ slug: string }>
  searchParams?: Promise<{ reviewPage?: string }>
}

const REVIEWS_PER_PAGE = 6

export async function generateMetadata({ params }: DiningDetailPageProps): Promise<Metadata> {
  const { slug } = await params
  const place = await getDiningBySlug(slug)
  if (!place) return { title: "Dining Place Not Found" }

  return {
    title: place.name,
    description: place.shortDesc,
    openGraph: {
      title: `${place.name} | LakbayNaawan`,
      description: place.shortDesc,
      images: place.coverImage ? [{ url: place.coverImage }] : [],
      type: "article",
    },
  }
}

export default async function DiningDetailPage({ params, searchParams }: DiningDetailPageProps) {
  const { slug } = await params
  const place = await getDiningBySlug(slug)
  if (!place) notFound()
  const opens = formatTime12h(place.openingTime)
  const closes = formatTime12h(place.closingTime)

  // Only moderated reviews are public; reviews are submitted through the
  // establishment's QR code, not from this page.
  const requestedPage = Math.max(1, Number((await searchParams)?.reviewPage) || 1)
  const { feedback: approvedReviews, total: totalReviews } = await getDiningFeedback({
    diningId: place.id,
    approvedOnly: true,
    page: requestedPage,
    pageSize: REVIEWS_PER_PAGE,
  })
  const reviewPages = Math.max(1, Math.ceil(totalReviews / REVIEWS_PER_PAGE))

  const generalImages = place.images.filter((i: DiningImageItem) => i.imageType === "GENERAL")
  const menuImages = place.images.filter((i: DiningImageItem) => i.imageType === "MENU")
  const coverImage = place.coverImage ?? generalImages[0]?.url ?? null

  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="relative h-56 sm:h-72 lg:h-[380px] overflow-hidden">
        {coverImage ? (
          <Image src={coverImage} alt={place.name} fill className="object-cover" priority sizes="100vw" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-amber-600/80 to-orange-500/60" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Link
              href="/dining"
              className="inline-flex items-center gap-1.5 text-white/70 hover:text-white text-sm mb-4 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Dining
            </Link>

            <div className="flex flex-wrap gap-2 mb-2">
              {place.availability === "NOT_AVAILABLE" && (
                <span className="inline-flex items-center rounded-full bg-stone-700 px-3 py-1 text-xs font-semibold text-white">
                  Currently Unavailable
                </span>
              )}
              {place.recommendedMeals.map((meal) => (
                <span key={meal} className="inline-flex items-center rounded-full bg-white/90 px-3 py-1 text-xs font-semibold text-stone-700">
                  {MEAL_LABELS[meal as DiningCategory]}
                </span>
              ))}
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
              {place.name}
            </h1>

            <div className="flex flex-wrap items-center gap-4 mt-2 text-white/80 text-sm">
              {place.rating > 0 && (
                <div className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  <span className="font-medium text-white">{place.rating.toFixed(1)}</span>
                  <span>({place.reviewCount} reviews)</span>
                </div>
              )}
              <div className="flex items-center gap-1">
                <MapPin className="h-4 w-4" />
                {place.barangay ? `${place.barangay}, ` : ""}Naawan
              </div>
              {place.priceMin != null && place.priceMax != null && (
                <div className="flex items-center gap-1">
                  <Banknote className="h-4 w-4" />
                  {formatCurrency(place.priceMin)} – {formatCurrency(place.priceMax)} / person
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            {/* About */}
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-stone-900 mb-3">About</h2>
              <p className="text-stone-600 leading-relaxed whitespace-pre-line">{place.description}</p>

              {place.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mt-4">
                  {place.tags.map((tag: DiningTagItem) => (
                    <Badge key={tag.id} variant="outline" className="rounded-full px-3 py-1 text-xs bg-stone-50">
                      {tag.name}
                    </Badge>
                  ))}
                </div>
              )}

              {place.specialties && (
                <div className="mt-4">
                  <h3 className="text-sm font-semibold text-stone-700 mb-1">Specialties / Popular Dishes</h3>
                  <p className="text-sm text-stone-500 whitespace-pre-line">{place.specialties}</p>
                </div>
              )}
            </div>

            {/* Photos */}
            {generalImages.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Photos</h2>
                <ImageGallery images={generalImages} spotName={place.name} />
              </div>
            )}

            {/* Menu photos */}
            {menuImages.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4 flex items-center gap-2">
                  <UtensilsCrossed className="h-5 w-5 text-amber-600" />
                  Menu
                </h2>
                <ImageGallery images={menuImages} spotName={`${place.name} menu`} />
              </div>
            )}

            {/* Nearby destinations */}
            {place.spots.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Near These Destinations</h2>
                <div className="flex flex-wrap gap-2">
                  {place.spots.map((s: DiningSpotItem) => (
                    <Link
                      key={s.id}
                      href={`/destinations/${s.slug}`}
                      className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 px-3 py-1.5 text-sm text-stone-600 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      {s.name}
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* Reviews */}
            <div id="reviews" className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-base font-bold text-stone-900 mb-4">Visitor Reviews</h2>
              {approvedReviews.length === 0 ? (
                <p className="text-sm text-stone-400">No reviews yet.</p>
              ) : (
                <div className="space-y-4">
                  {approvedReviews.map((review: DiningFeedbackItem) => (
                    <div key={review.id} className="border-b border-stone-100 last:border-0 pb-4 last:pb-0">
                      <div className="flex items-center justify-between mb-1">
                        <p className="text-sm font-semibold text-stone-900">
                          {review.visitorName?.trim() || "Anonymous"}
                        </p>
                        <div className="flex items-center gap-1">
                          {review.sentiment === "POSITIVE" && <ThumbsUp className="h-3.5 w-3.5 text-emerald-500" />}
                          {review.sentiment === "NEGATIVE" && <ThumbsDown className="h-3.5 w-3.5 text-red-500" />}
                          {review.sentiment === "NEUTRAL" && <Minus className="h-3.5 w-3.5 text-stone-400" />}
                          <span className="flex items-center gap-0.5 text-xs font-medium text-stone-600">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {review.rating}
                          </span>
                        </div>
                      </div>
                      {review.comment && <p className="text-sm text-stone-600">{review.comment}</p>}
                      {review.managerReply && (
                        <div className="mt-2 ml-4 rounded-xl bg-stone-50 border border-stone-100 px-3 py-2">
                          <p className="text-xs font-semibold text-stone-700 mb-0.5">Response from management</p>
                          <p className="text-xs text-stone-500">{review.managerReply}</p>
                        </div>
                      )}
                    </div>
                  ))}
                  {reviewPages > 1 && (
                    <div className="flex items-center justify-between pt-2 text-xs text-stone-500">
                      <span>
                        Showing {(requestedPage - 1) * REVIEWS_PER_PAGE + 1}–
                        {Math.min(requestedPage * REVIEWS_PER_PAGE, totalReviews)} of {totalReviews} reviews
                      </span>
                      <div className="flex gap-2">
                        {requestedPage > 1 && (
                          <Link href={`/dining/${slug}?reviewPage=${requestedPage - 1}#reviews`} scroll={false} className="font-semibold text-emerald-700 hover:underline">
                            ← Newer
                          </Link>
                        )}
                        {requestedPage < reviewPages && (
                          <Link href={`/dining/${slug}?reviewPage=${requestedPage + 1}#reviews`} scroll={false} className="font-semibold text-emerald-700 hover:underline">
                            Older →
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4 lg:sticky lg:top-6 self-start">
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6 space-y-4">
              {/* The manager's saved values; each line is hidden when not provided (Revision Report v3 §8) */}
              {(opens || closes) && (
                <div className="flex items-start gap-2 text-sm" aria-label="Operating hours">
                  <Clock className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-stone-500">Operating Hours</p>
                    <p className="font-medium text-stone-900">
                      {opens && closes ? `${opens} – ${closes}` : opens ? `Opens at ${opens}` : `Closes at ${closes}`}
                    </p>
                  </div>
                </div>
              )}
              {place.avgWaitMinutes != null && (
                <div className="flex items-start gap-2 text-sm" aria-label="Average wait time">
                  <Timer className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-stone-500">Average Wait Time</p>
                    <p className="font-medium text-stone-900">~{place.avgWaitMinutes} minutes</p>
                  </div>
                </div>
              )}

              <div className="flex items-start gap-2 text-sm">
                <MapPin className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                <p className="text-stone-600">{place.barangay ? `${place.barangay}, ` : ""}{place.address}</p>
              </div>

              {place.contactPhone && (
                <a href={`tel:${place.contactPhone}`} className="flex items-center gap-2 text-sm text-stone-600 hover:text-emerald-700">
                  <Phone className="h-4 w-4 text-stone-400 shrink-0" />
                  {place.contactPhone}
                </a>
              )}

              {place.website && (
                <a href={place.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-sm text-sky-600 hover:underline">
                  <Globe className="h-4 w-4 shrink-0" />
                  Visit Website
                </a>
              )}

              <Separator />

              <div className="flex flex-col gap-2">
                {place.googleMapsUrl && (
                  <a
                    href={place.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100 transition-colors"
                  >
                    <MapPin className="h-4 w-4" />
                    View on Google Maps
                  </a>
                )}
                {place.facebookUrl && (
                  <a
                    href={place.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100 transition-colors"
                  >
                    <Globe className="h-4 w-4" />
                    Facebook Page
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
