import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import {
  MapPin,
  Clock,
  Phone,
  Mail,
  Globe,
  Star,
  Banknote,
  ArrowLeft,
  Navigation,
  ShieldAlert,
  Lightbulb,
  CalendarPlus,
  Users,
  MessageSquare,
  ClipboardList,
  Car,
  ThumbsUp,
  ThumbsDown,
  Minus,
} from "lucide-react"
import { getSpotBySlug, getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getFeedback } from "@/lib/services/feedback.service"
import { getAvailableDrivers } from "@/lib/services/driver.service"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { DestinationCard } from "@/components/shared/destination-card"
import { formatCurrency } from "@/lib/utils/format"
import type { TouristSpotCard } from "@/types"

type SpotDetail = NonNullable<Awaited<ReturnType<typeof getSpotBySlug>>>
type SpotAmenityItem = SpotDetail["amenities"][number]
type SpotActivityItem = SpotDetail["activities"][number]
type SpotFareRateItem = SpotDetail["fareRates"][number]
type SpotListItem = Awaited<ReturnType<typeof getPublishedSpots>>["spots"][number]
type SpotImageItem = SpotDetail["images"][number]
type FeedbackItem = Awaited<ReturnType<typeof getFeedback>>["feedback"][number]
type DriverItem = Awaited<ReturnType<typeof getAvailableDrivers>>[number]

interface DestinationPageProps {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: DestinationPageProps): Promise<Metadata> {
  const { slug } = await params
  const spot = await getSpotBySlug(slug)
  if (!spot || spot.status !== "PUBLISHED") return { title: "Destination Not Found" }

  return {
    title: spot.name,
    description: spot.shortDesc,
    openGraph: {
      title: `${spot.name} | LakbayNaawan`,
      description: spot.shortDesc,
      images: spot.coverImage ? [{ url: spot.coverImage }] : [],
      type: "article",
    },
    other: {
      "geo.placename": spot.name,
      "geo.position": `${spot.lat};${spot.lng}`,
    },
  }
}

export const dynamic = "force-dynamic"

function SentimentIcon({ sentiment }: { sentiment: string }) {
  if (sentiment === "POSITIVE") return <ThumbsUp className="h-3.5 w-3.5 text-emerald-500" />
  if (sentiment === "NEGATIVE") return <ThumbsDown className="h-3.5 w-3.5 text-red-500" />
  return <Minus className="h-3.5 w-3.5 text-stone-400" />
}

function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={`h-3.5 w-3.5 ${i < rating ? "fill-amber-400 text-amber-400" : "text-stone-200"}`}
        />
      ))}
    </div>
  )
}

export default async function DestinationPage({ params }: DestinationPageProps) {
  const { slug } = await params
  const [spot, relatedResult, availableDrivers] = await Promise.all([
    getSpotBySlug(slug),
    getPublishedSpots({ pageSize: 6 }),
    getAvailableDrivers(),
  ])

  if (!spot || spot.status !== "PUBLISHED") notFound()

  // Get approved reviews for this specific spot
  const spotReviews = await getFeedback({ spotId: spot.id, page: 1, pageSize: 6 })
  const drivers: DriverItem[] = availableDrivers.slice(0, 5)

  const coverImage =
    spot.images.find((i: SpotImageItem) => i.isCover)?.url ?? spot.coverImage ?? spot.images[0]?.url ?? null
  const otherImages = spot.images.filter((i: SpotImageItem) => i.url !== coverImage)

  // Related: same category first, exclude current, limit 3
  const relatedSpots: TouristSpotCard[] = relatedResult.spots
    .filter((s: SpotListItem) => s.slug !== slug)
    .sort((a: SpotListItem, b: SpotListItem) => {
      const aMatch = a.category?.id === spot.categoryId ? -1 : 0
      const bMatch = b.category?.id === spot.categoryId ? -1 : 0
      return aMatch - bMatch
    })
    .slice(0, 3)
    .map((s: SpotListItem) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      shortDesc: s.shortDesc,
      coverImage: s.coverImage,
      address: s.address,
      barangay: s.barangay,
      entryFee: (s as { adultFee?: number | null }).adultFee ?? (s as { entryFee?: number | null }).entryFee ?? null,
      rating: s.rating,
      reviewCount: s.reviewCount,
      visitCount: s.visitCount,
      status: s.status as TouristSpotCard["status"],
      category: s.category
        ? { id: s.category.id, name: s.category.name, icon: s.category.icon, color: s.category.color }
        : null,
    }))

  const adultFee = spot.adultFee ?? spot.entryFee
  const feeLabel =
    adultFee === null || adultFee === 0
      ? "Free Entrance"
      : formatCurrency(adultFee)

  // Separate cottage rates from general fare rates
  const cottageRates = spot.fareRates.filter((r: SpotFareRateItem) =>
    r.label.toLowerCase().includes("cottage") || r.label.toLowerCase().includes("room") || r.label.toLowerCase().includes("hut")
  )
  const otherFareRates = spot.fareRates.filter((r: SpotFareRateItem) => !cottageRates.includes(r))

  const cottagePriceMin = cottageRates.length > 0 ? Math.min(...cottageRates.map((r: SpotFareRateItem) => r.amount)) : null
  const cottagePriceMax = cottageRates.length > 0 ? Math.max(...cottageRates.map((r: SpotFareRateItem) => r.amount)) : null

  return (
    <div className="min-h-screen bg-stone-50">
      {/* JSON-LD structured data */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "TouristAttraction",
            name: spot.name,
            description: spot.description,
            address: { "@type": "PostalAddress", streetAddress: spot.address, addressRegion: "Misamis Oriental", addressCountry: "PH" },
            geo: { "@type": "GeoCoordinates", latitude: spot.lat, longitude: spot.lng },
          }),
        }}
      />

      {/* Hero */}
      <div className="relative h-56 sm:h-72 lg:h-[420px] overflow-hidden">
        {coverImage ? (
          <Image
            src={coverImage}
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
              background: `linear-gradient(135deg, ${spot.category?.color ?? "#059669"}cc, ${spot.category?.color ?? "#0284C7"}88)`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />

        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl">
            <Link
              href="/destinations"
              className="inline-flex items-center gap-1.5 text-white/70 hover:text-white text-sm mb-4 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Destinations
            </Link>

            <div className="flex flex-wrap items-end gap-4">
              <div>
                {spot.category && (
                  <span
                    className="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold text-white mb-2"
                    style={{ backgroundColor: spot.category.color }}
                  >
                    {spot.category.name}
                  </span>
                )}
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">
                  {spot.name}
                </h1>
                <div className="flex flex-wrap items-center gap-4 mt-2 text-white/80 text-sm">
                  {spot.rating > 0 && (
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <span className="font-medium text-white">{spot.rating.toFixed(1)}</span>
                      <span>({spot.reviewCount} reviews)</span>
                    </div>
                  )}
                  {spot.visitCount > 0 && (
                    <div className="flex items-center gap-1">
                      <Users className="h-4 w-4" />
                      <span>{spot.visitCount.toLocaleString()} visitors</span>
                    </div>
                  )}
                  <div className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    {spot.barangay ? `${spot.barangay}, ` : ""}Naawan
                  </div>
                  <div className="flex items-center gap-1">
                    <Banknote className="h-4 w-4" />
                    {feeLabel}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description */}
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="text-lg font-semibold text-stone-900 mb-3">About</h2>
              <p className="text-stone-600 leading-relaxed whitespace-pre-line">
                {spot.description}
              </p>
            </div>

            {/* Gallery */}
            {otherImages.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">
                  Gallery <span className="text-stone-400 font-normal text-sm">({otherImages.length} photo{otherImages.length !== 1 ? "s" : ""})</span>
                </h2>
                <ImageGallery images={otherImages} spotName={spot.name} />
              </div>
            )}

            {/* Amenities */}
            {spot.amenities.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Amenities</h2>
                <div className="flex flex-wrap gap-2">
                  {spot.amenities.map((a: SpotAmenityItem) => (
                    <Badge
                      key={a.id}
                      variant="outline"
                      className="rounded-full px-3 py-1.5 text-sm border-stone-200"
                    >
                      {a.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Activities */}
            {spot.activities.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Activities</h2>
                <div className="flex flex-wrap gap-2">
                  {spot.activities.map((a: SpotActivityItem) => (
                    <Badge
                      key={a.id}
                      variant="outline"
                      className="rounded-full px-3 py-1.5 text-sm bg-emerald-50 text-emerald-700 border-emerald-200"
                    >
                      {a.name}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            {/* Rules & Regulations */}
            {(spot as SpotDetail & { rulesAndRegulations?: string | null }).rulesAndRegulations && (
              <div className="bg-red-50 rounded-2xl border border-red-200 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <ClipboardList className="h-5 w-5 text-red-600" />
                  <h2 className="text-base font-semibold text-red-800">Rules &amp; Regulations</h2>
                </div>
                <p className="text-red-700 text-sm leading-relaxed whitespace-pre-line">
                  {(spot as SpotDetail & { rulesAndRegulations?: string | null }).rulesAndRegulations}
                </p>
              </div>
            )}

            {/* Safety Notes */}
            {spot.safetyNotes && (
              <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <ShieldAlert className="h-5 w-5 text-amber-600" />
                  <h2 className="text-base font-semibold text-amber-800">Safety Notes</h2>
                </div>
                <p className="text-amber-700 text-sm leading-relaxed whitespace-pre-line">
                  {spot.safetyNotes}
                </p>
              </div>
            )}

            {/* Travel Tips */}
            {spot.travelTips && (
              <div className="bg-sky-50 rounded-2xl border border-sky-200 p-6">
                <div className="flex items-center gap-2 mb-3">
                  <Lightbulb className="h-5 w-5 text-sky-600" />
                  <h2 className="text-base font-semibold text-sky-800">Travel Tips</h2>
                </div>
                <p className="text-sky-700 text-sm leading-relaxed whitespace-pre-line">
                  {spot.travelTips}
                </p>
              </div>
            )}

            {/* Fare Rates */}
            {spot.fareRates.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4">Entrance Fees</h2>
                <div className="space-y-2">
                  {otherFareRates.map((r: SpotFareRateItem) => (
                    <div
                      key={r.id}
                      className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0"
                    >
                      <div>
                        <span className="text-sm font-medium text-stone-800">{r.label}</span>
                        {r.description && (
                          <p className="text-xs text-stone-500">{r.description}</p>
                        )}
                      </div>
                      <span className="text-sm font-semibold text-stone-900">
                        {formatCurrency(r.amount)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Cottage rates subsection */}
                {cottageRates.length > 0 && (
                  <>
                    <h2 className="text-base font-semibold text-stone-900 mt-6 mb-3">Cottage Rates</h2>
                    <div className="rounded-xl bg-stone-50 border border-stone-200 px-4 py-3 mb-3 flex items-center justify-between">
                      <span className="text-sm text-stone-600">Price range</span>
                      <span className="text-sm font-bold text-emerald-700">
                        {formatCurrency(cottagePriceMin!)} – {formatCurrency(cottagePriceMax!)}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {cottageRates.map((r: SpotFareRateItem) => (
                        <div
                          key={r.id}
                          className="flex items-center justify-between py-2 border-b border-stone-100 last:border-0"
                        >
                          <div>
                            <span className="text-sm font-medium text-stone-800">{r.label}</span>
                            {r.description && (
                              <p className="text-xs text-stone-500">{r.description}</p>
                            )}
                          </div>
                          <span className="text-sm font-semibold text-stone-900">
                            {formatCurrency(r.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Driver Suggestions */}
            {drivers.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <div className="flex items-center gap-2 mb-1">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100">
                    <Car className="h-4 w-4 text-emerald-700" />
                  </div>
                  <h2 className="text-base font-bold text-stone-900">Suggested Drivers</h2>
                </div>
                <p className="text-xs text-stone-500 mb-4 ml-10">
                  Contact a local driver to get to this destination. These are suggestions only.
                </p>
                <div className="space-y-2">
                  {drivers.map((driver) => (
                    <div
                      key={driver.id}
                      className="flex items-center justify-between rounded-xl border border-stone-100 bg-stone-50 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{driver.name}</p>
                        <p className="text-xs text-stone-500">{driver.vehicleType}</p>
                      </div>
                      {driver.phone && (
                        <a
                          href={`tel:${driver.phone}`}
                          className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors"
                        >
                          <Phone className="h-3 w-3" />
                          {driver.phone}
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Itinerary CTA */}
            <div>
              <Button asChild className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white h-11">
                <Link href="/itinerary">
                  <CalendarPlus className="mr-2 h-4 w-4" />
                  Plan an Itinerary
                </Link>
              </Button>
            </div>

            {/* Reviews Section (replaces QR section) */}
            <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
                    <MessageSquare className="h-4 w-4 text-amber-700" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-stone-900">Visitor Reviews</h2>
                    {spot.rating > 0 && (
                      <div className="flex items-center gap-1.5">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                        <span className="text-xs font-semibold text-stone-700">{spot.rating.toFixed(1)}</span>
                        <span className="text-xs text-stone-400">({spot.reviewCount} review{spot.reviewCount !== 1 ? "s" : ""})</span>
                      </div>
                    )}
                  </div>
                </div>
                <Link
                  href={`/review/${spot.slug}`}
                  className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-700 hover:bg-amber-100 transition-colors"
                >
                  Leave a Review
                </Link>
              </div>

              {spotReviews.feedback.length === 0 ? (
                <div className="rounded-xl bg-stone-50 border border-stone-100 px-4 py-8 text-center">
                  <Star className="h-8 w-8 text-stone-300 mx-auto mb-2" />
                  <p className="text-sm text-stone-500">No reviews yet. Be the first to share your experience!</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {spotReviews.feedback.map((review: FeedbackItem) => (
                    <div key={review.id} className="rounded-xl border border-stone-100 bg-stone-50 p-4">
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold text-stone-900">
                              {review.visitorName ?? "Anonymous Visitor"}
                            </p>
                            <SentimentIcon sentiment={review.sentiment} />
                          </div>
                          <StarRating rating={review.rating} />
                        </div>
                        <span className="text-[11px] text-stone-400 shrink-0">
                          {new Date(review.createdAt).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}
                        </span>
                      </div>
                      {review.comment && (
                        <p className="text-sm text-stone-600 leading-relaxed">{review.comment}</p>
                      )}
                      {review.managerReply && (
                        <div className="mt-2 pl-3 border-l-2 border-emerald-300">
                          <p className="text-xs font-semibold text-emerald-700 mb-0.5">Manager Reply</p>
                          <p className="text-xs text-stone-600">{review.managerReply}</p>
                        </div>
                      )}
                    </div>
                  ))}
                  {spotReviews.total > 6 && (
                    <p className="text-xs text-stone-400 text-center pt-1">
                      Showing 6 of {spotReviews.total} reviews
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-stone-100 p-6 space-y-4">
              {/* Visitor stats */}
              {spot.visitCount > 0 && (
                <>
                  <div className="flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3">
                    <Users className="h-5 w-5 text-emerald-600 shrink-0" />
                    <div>
                      <p className="text-xs text-emerald-600">Total Visitors</p>
                      <p className="text-lg font-bold text-emerald-800">{spot.visitCount.toLocaleString()}</p>
                    </div>
                  </div>
                  <Separator />
                </>
              )}

              {/* Fees */}
              {(adultFee !== null || spot.childFee !== null || spot.seniorFee !== null) && (
                <>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                      Entrance Fees
                    </p>
                    <div className="space-y-1.5">
                      {adultFee !== null && (
                        <div className="flex justify-between text-sm">
                          <span className="text-stone-600">Adult</span>
                          <span className="font-semibold text-stone-900">
                            {adultFee === 0 ? "Free" : formatCurrency(adultFee)}
                          </span>
                        </div>
                      )}
                      {spot.childFee !== null && (
                        <div className="flex justify-between text-sm">
                          <span className="text-stone-600">Children</span>
                          <span className="font-semibold text-stone-900">
                            {spot.childFee === 0 ? "Free" : formatCurrency(spot.childFee)}
                          </span>
                        </div>
                      )}
                      {spot.seniorFee !== null && (
                        <div className="flex justify-between text-sm">
                          <span className="text-stone-600">Senior / PWD</span>
                          <span className="font-semibold text-stone-900">
                            {spot.seniorFee === 0 ? "Free" : formatCurrency(spot.seniorFee)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                  {cottagePriceMin !== null && <Separator />}
                </>
              )}

              {/* Cottage rate summary in sidebar */}
              {cottagePriceMin !== null && (
                <>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-2">
                      Cottage Rates
                    </p>
                    <div className="flex justify-between text-sm">
                      <span className="text-stone-600">From</span>
                      <span className="font-semibold text-stone-900">{formatCurrency(cottagePriceMin)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-stone-600">Up to</span>
                      <span className="font-semibold text-stone-900">{formatCurrency(cottagePriceMax!)}</span>
                    </div>
                  </div>
                  <Separator />
                </>
              )}

              {/* Hours */}
              {(spot.openingTime || spot.closingTime) && (
                <>
                  <div className="flex items-start gap-3">
                    <Clock className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-xs text-stone-500">Operating Hours</p>
                      <p className="text-sm font-medium text-stone-900">
                        {spot.openingTime} – {spot.closingTime}
                      </p>
                    </div>
                  </div>
                  <Separator />
                </>
              )}

              {/* Contact */}
              {spot.contactPhone && (
                <div className="flex items-start gap-3">
                  <Phone className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-stone-500">Phone</p>
                    <p className="text-sm font-medium text-stone-900">{spot.contactPhone}</p>
                  </div>
                </div>
              )}
              {spot.contactEmail && (
                <div className="flex items-start gap-3">
                  <Mail className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-xs text-stone-500">Email</p>
                    <a
                      href={`mailto:${spot.contactEmail}`}
                      className="text-sm font-medium text-emerald-600 hover:underline"
                    >
                      {spot.contactEmail}
                    </a>
                  </div>
                </div>
              )}

              {/* Address */}
              <Separator />
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-stone-400 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-stone-500">Address</p>
                  <p className="text-sm text-stone-900">{spot.address}</p>
                </div>
              </div>
            </div>

            {/* External links */}
            {(spot.facebookUrl || spot.googleMapsUrl || spot.website) && (
              <div className="bg-white rounded-2xl border border-stone-100 p-5 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-3">
                  Links
                </p>
                {spot.googleMapsUrl && (
                  <a
                    href={spot.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-stone-700 hover:text-emerald-700 transition-colors"
                  >
                    <Navigation className="h-4 w-4 text-stone-400" />
                    Get Directions
                  </a>
                )}
                {spot.facebookUrl && (
                  <a
                    href={spot.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-stone-700 hover:text-sky-700 transition-colors"
                  >
                    <Globe className="h-4 w-4 text-stone-400" />
                    Facebook Page
                  </a>
                )}
                {spot.website && (
                  <a
                    href={spot.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-sm text-stone-700 hover:text-emerald-700 transition-colors"
                  >
                    <Globe className="h-4 w-4 text-stone-400" />
                    Visit Website
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Related destinations */}
      {relatedSpots.length > 0 && (
        <section className="bg-stone-50 border-t border-stone-100 py-12 sm:py-16">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6 sm:mb-8">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
                  You May Also Like
                </h2>
                <p className="text-stone-500 text-sm mt-1">More destinations in Naawan</p>
              </div>
              <Button asChild variant="outline" className="rounded-xl hidden sm:flex">
                <Link href="/destinations">
                  Explore More
                  <ArrowLeft className="ml-2 h-4 w-4 rotate-180" />
                </Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
              {relatedSpots.map((s: TouristSpotCard) => (
                <DestinationCard key={s.id} spot={s} />
              ))}
            </div>
            <div className="mt-6 text-center sm:hidden">
              <Button asChild variant="outline" className="rounded-xl w-full">
                <Link href="/destinations">Explore All Destinations</Link>
              </Button>
            </div>
          </div>
        </section>
      )}
    </div>
  )
}
