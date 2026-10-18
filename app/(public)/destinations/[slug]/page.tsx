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
  CalendarPlus,
  Users,
  MessageSquare,
  Shield,
  CheckCircle2,
  ThumbsUp,
  ThumbsDown,
  Minus,
  BadgeCheck,
  UtensilsCrossed,
  BedDouble,
  ChevronRight,
  ChevronDown,
  Home,
  Sparkles,
  Images,
  ExternalLink,
  Share2,
} from "lucide-react"
import { ShareButton } from "@/components/shared/share-button"
import { LocationMapPreview } from "@/components/features/accommodations/location-map-preview"
import { mapsUrlFor } from "@/components/features/accommodations/place-contact-cards"
import { getSpotBySlug, getPublishedSpots } from "@/lib/services/tourist-spots.service"
import { getOfferingsForSpot } from "@/lib/services/activity-offerings.service"
import { ActivitiesOffered } from "@/components/features/destinations/activities-offered"
import { SpotAccommodationSection } from "@/components/features/destinations/spot-accommodation-section"
import { getAccommodationsForSpot } from "@/lib/services/accommodations.service"
import { getFeedback } from "@/lib/services/feedback.service"
import { getActiveFeeSchedules, getStartingAdultFee } from "@/lib/services/fee-schedule.service"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { DestinationCard } from "@/components/shared/destination-card"
import { FeeScheduleDialog } from "@/components/features/destinations/fee-schedule-dialog"
import { formatCurrency } from "@/lib/utils/format"
import type { TouristSpotCard } from "@/types"

type SpotDetail = NonNullable<Awaited<ReturnType<typeof getSpotBySlug>>>
type SpotAmenityItem = SpotDetail["amenities"][number]
type SpotFareRateItem = SpotDetail["fareRates"][number]
type SpotListItem = Awaited<ReturnType<typeof getPublishedSpots>>["spots"][number]
type SpotImageItem = SpotDetail["images"][number]
type SpotDiningItem = SpotDetail["diningOptions"][number]
type FeedbackItem = Awaited<ReturnType<typeof getFeedback>>["feedback"][number]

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
  const [spot, relatedResult] = await Promise.all([
    getSpotBySlug(slug),
    getPublishedSpots({ pageSize: 6 }),
  ])

  if (!spot || spot.status !== "PUBLISHED") notFound()

  const [feeSchedules, offerings, spotAccommodations] = await Promise.all([
    getActiveFeeSchedules(spot.id),
    getOfferingsForSpot(spot.id, { activeOnly: true }),
    getAccommodationsForSpot(spot.id),
  ])

  // Get approved reviews for this specific spot
  const rawReviews = await getFeedback({ spotId: spot.id, page: 1, pageSize: 12 })
  const approvedFeedback = rawReviews.feedback.filter((r) => r.isApproved).slice(0, 6)

  const coverImage =
    spot.images.find((i: SpotImageItem) => i.isCover)?.url ?? spot.coverImage ?? spot.images[0]?.url ?? null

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
      isCertified: s.isCertified,
    }))

  const adultFee = getStartingAdultFee(feeSchedules, spot.adultFee ?? spot.entryFee)
  const feeLabel =
    adultFee === null || adultFee === 0
      ? "Free Entrance"
      : feeSchedules.length > 0
        ? `Starting at ${formatCurrency(adultFee)}`
        : formatCurrency(adultFee)

  const mapsUrl = mapsUrlFor(spot)
  const tabs = [
    { href: "#overview", label: "Overview", icon: Home },
    ...(offerings.length ? [{ href: "#activities", label: "Activities Offered", icon: Sparkles }] : []),
    ...(spotAccommodations.length ? [{ href: "#accommodation", label: "Accommodations", icon: BedDouble }] : []),
    ...(spot.images.length ? [{ href: "#gallery", label: "Photo Gallery", icon: Images }] : []),
    ...(spot.amenities.length ? [{ href: "#amenities", label: "Amenities", icon: CheckCircle2 }] : []),
    { href: "#location", label: "Location & Contact", icon: MapPin },
  ]
  const longAbout = spot.description.length > 320

  // Separate cottage rates from general fare rates
  const cottageRates = spot.fareRates.filter((r: SpotFareRateItem) =>
    r.label.toLowerCase().includes("cottage") || r.label.toLowerCase().includes("room") || r.label.toLowerCase().includes("hut")
  )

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

      {/* Hero — breadcrumb, title card, Share (Revision Report v2 §6.6 concept) */}
      <div className="relative h-64 sm:h-80 lg:h-[400px] overflow-hidden">
        {coverImage ? (
          <Image src={coverImage} alt={spot.name} fill className="object-cover" priority sizes="100vw" />
        ) : (
          <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${spot.category?.color ?? "#059669"}cc, ${spot.category?.color ?? "#0284C7"}88)` }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/40" />
        <nav aria-label="Breadcrumb" className="absolute top-0 inset-x-0">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-4 flex flex-wrap items-center gap-1.5 text-sm text-white/90">
            <Link href="/" className="hover:text-white">Home</Link><ChevronRight className="h-3.5 w-3.5" />
            <Link href="/destinations" className="hover:text-white">Destinations</Link><ChevronRight className="h-3.5 w-3.5" />
            <span className="text-white">{spot.name}</span>
          </div>
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-7xl flex flex-wrap items-end justify-between gap-4">
            <div className="rounded-2xl bg-black/35 px-5 py-4 backdrop-blur-sm">
              <Link href="/destinations" className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs text-white/90 hover:bg-white/25 mb-3">
                <ArrowLeft className="h-3.5 w-3.5" />Back to Destinations
              </Link>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight">{spot.name}</h1>
              <p className="mt-1.5 flex items-center gap-1.5 text-sm text-white/90"><MapPin className="h-4 w-4" />{spot.address}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-white/85 text-sm">
                {spot.category && <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold text-white" style={{ backgroundColor: spot.category.color }}>{spot.category.name}</span>}
                {spot.isCertified && <span className="inline-flex items-center gap-1 text-xs font-semibold"><BadgeCheck className="h-4 w-4 text-emerald-300" />Certified Tourism of Naawan</span>}
                {spot.rating > 0 && <span className="flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" /><span className="font-medium text-white">{spot.rating.toFixed(1)}</span>({spot.reviewCount} reviews)</span>}
                {spot.visitCount > 0 && <span className="flex items-center gap-1"><Users className="h-4 w-4" />{spot.visitCount.toLocaleString()} visitors</span>}
                <span className="flex items-center gap-1"><Banknote className="h-4 w-4" />{feeLabel}</span>
              </div>
            </div>
            <ShareButton title={spot.name} className="inline-flex items-center gap-1.5 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-stone-800 shadow-lg hover:bg-stone-50" />
          </div>
        </div>
      </div>

      {/* Section tabs */}
      <nav aria-label="Destination sections" className="sticky top-16 z-20 border-b border-stone-100 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex gap-1 overflow-x-auto py-2">
          {tabs.map(({ href, label, icon: Icon }, i) => (
            <a key={href} href={href} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${i === 0 ? "bg-emerald-50 text-emerald-800" : "text-stone-600 hover:bg-stone-50 hover:text-emerald-700"}`}>
              <Icon className="h-4 w-4" />{label}
            </a>
          ))}
        </div>
      </nav>

      {/* Content */}
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Description */}
            <section id="overview" aria-label={`About ${spot.name}`} className="scroll-mt-32 bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
              <h2 className="flex items-center gap-3 text-lg font-bold text-stone-900 mb-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white"><Home className="h-5 w-5" /></span>About {spot.name}
              </h2>
              {longAbout ? (
                <details className="group">
                  <summary className="list-none cursor-pointer">
                    <p className="text-stone-600 leading-relaxed whitespace-pre-line line-clamp-3 group-open:line-clamp-none">{spot.description}</p>
                    <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 group-open:hidden">Show More <ChevronDown className="h-4 w-4" /></span>
                  </summary>
                </details>
              ) : (
                <p className="text-stone-600 leading-relaxed whitespace-pre-line">{spot.description}</p>
              )}
            </section>

            {/* Activities Offered — each opens an Activity Details panel */}
            <div id="activities" className="scroll-mt-32" />
            <ActivitiesOffered
              spotName={spot.name}
              spotSlug={spot.slug}
              offerings={offerings.map((o) => ({
                id: o.id,
                // No offering or activity photo → the destination's own cover, never an empty tile
                photoUrl: o.photoUrls[0] ?? o.photoUrl ?? o.activity.coverImage ?? coverImage,
                description: o.description,
                activity: { name: o.activity.name, slug: o.activity.slug, icon: o.activity.icon, coverImage: o.activity.coverImage, description: null },
              }))}
            />

            {/* Rooms of the accommodation at this same place (no copied data) */}
            <SpotAccommodationSection spotName={spot.name} accommodations={spotAccommodations} />

            {/* Where to Eat */}
            {spot.diningOptions.filter((d: SpotDiningItem) => d.availability === "AVAILABLE").length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <h2 className="text-lg font-semibold text-stone-900 mb-4 flex items-center gap-2">
                  <UtensilsCrossed className="h-5 w-5 text-amber-600" />
                  Where to Eat
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {spot.diningOptions
                    .filter((d: SpotDiningItem) => d.availability === "AVAILABLE")
                    .map((d: SpotDiningItem) => (
                      <Link
                        key={d.id}
                        href={`/dining/${d.slug}`}
                        className="flex gap-3 rounded-xl border border-stone-200 p-3 hover:border-amber-300 hover:shadow-sm transition-all"
                      >
                        <div className="relative h-16 w-16 shrink-0 rounded-lg overflow-hidden bg-stone-100">
                          {d.coverImage ? (
                            <Image src={d.coverImage} alt={d.name} fill className="object-cover" sizes="64px" />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center">
                              <UtensilsCrossed className="h-6 w-6 text-stone-300" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-stone-900 text-sm truncate">{d.name}</p>
                          <p className="text-xs text-stone-500 line-clamp-2">{d.shortDesc}</p>
                          {(d.priceMin != null || d.priceMax != null) && (
                            <p className="text-xs font-medium text-amber-700 mt-1">
                              ₱{d.priceMin ?? 0}–₱{d.priceMax ?? 0} / person
                            </p>
                          )}
                        </div>
                      </Link>
                    ))}
                </div>
              </div>
            )}

            {/* Cottage Rates */}
            {cottageRates.length > 0 && (
              <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100">
                    <svg className="h-4 w-4 text-amber-700" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                    </svg>
                  </div>
                  <h2 className="text-base font-bold text-stone-900">Cottage Rates</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-stone-200">
                        <th className="text-left py-2 pr-4 text-xs font-bold text-stone-500 uppercase tracking-wide">Cottage Type</th>
                        <th className="text-left py-2 pr-4 text-xs font-bold text-stone-500 uppercase tracking-wide">Capacity</th>
                        <th className="text-right py-2 text-xs font-bold text-stone-500 uppercase tracking-wide">Rate (Per Day)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cottageRates.map((r: SpotFareRateItem) => (
                        <tr key={r.id} className="border-b border-stone-100 last:border-0">
                          <td className="py-3 pr-4 font-medium text-stone-900">{r.label}</td>
                          <td className="py-3 pr-4 text-stone-500">{r.description ?? "—"}</td>
                          <td className="py-3 text-right font-semibold text-emerald-700">{formatCurrency(r.amount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Rules & Regulations */}
            {spot.rulesAndRegulations && (
              <div className="bg-sky-50 rounded-2xl border border-sky-100 p-4 sm:p-6">
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-100">
                    <Shield className="h-4 w-4 text-sky-700" />
                  </div>
                  <h2 className="text-base font-bold text-stone-900">Rules &amp; Regulations</h2>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2">
                  {spot.rulesAndRegulations.split("\n").filter((r) => r.trim()).map((rule, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                      <span className="text-sm text-stone-700 leading-snug">{rule.trim()}</span>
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
              </div>

              {approvedFeedback.length === 0 ? (
                <div className="rounded-xl bg-stone-50 border border-stone-100 px-4 py-8 text-center">
                  <Star className="h-8 w-8 text-stone-300 mx-auto mb-2" />
                  <p className="text-sm text-stone-500">No reviews yet. Scan the QR code at the destination to leave a review.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {approvedFeedback.map((review: FeedbackItem) => (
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
                  {rawReviews.total > 6 && (
                    <p className="text-xs text-stone-400 text-center pt-1">
                      Showing 6 of {rawReviews.total} reviews
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-4">
            <section id="location" aria-label="Location & Contact" className="scroll-mt-32 bg-white rounded-2xl border border-stone-100 p-5 space-y-3">
              <h2 className="flex items-center gap-2.5 font-bold text-stone-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"><MapPin className="h-4 w-4" /></span>Location &amp; Contact
              </h2>
              {spot.lat != null && spot.lng != null && <LocationMapPreview lat={spot.lat} lng={spot.lng} label={spot.name} />}
              <ul className="space-y-2.5 text-sm">
                <li className="flex items-start gap-2.5"><MapPin className="h-4 w-4 mt-0.5 shrink-0 text-stone-500" /><span className="text-stone-700">{spot.address}</span></li>
                {spot.contactPhone && <li><a href={`tel:${spot.contactPhone}`} className="flex items-center gap-2.5 text-stone-700 hover:text-emerald-700"><Phone className="h-4 w-4 shrink-0 text-stone-500" />{spot.contactPhone}</a></li>}
                {spot.contactEmail && <li><a href={`mailto:${spot.contactEmail}`} className="flex items-center gap-2.5 text-emerald-700 hover:underline"><Mail className="h-4 w-4 shrink-0 text-stone-500" />{spot.contactEmail}</a></li>}
                {spot.facebookUrl && <li><a href={spot.facebookUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 font-medium text-blue-600 hover:underline"><Share2 className="h-4 w-4 shrink-0" />{spot.name} Facebook Page</a></li>}
                {spot.website && <li><a href={spot.website} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2.5 text-emerald-700 hover:underline"><Globe className="h-4 w-4 shrink-0 text-stone-500" />Visit Website</a></li>}
              </ul>
              {mapsUrl && (
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">
                  <Navigation className="h-4 w-4" />View on Google Maps<ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </section>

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
              {feeSchedules.length > 0 ? (
                <>
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">
                      Entrance Fees
                    </p>
                    <div>
                      <p className="text-[11px] text-stone-400">Starting at</p>
                      <p className="text-xl font-bold text-stone-900">
                        {adultFee === 0 ? "Free" : formatCurrency(adultFee!)}
                        <span className="text-xs font-normal text-stone-400"> / Adult</span>
                      </p>
                    </div>
                    <p className="text-[11px] text-stone-400">Rates vary by day and schedule.</p>
                    <FeeScheduleDialog schedules={feeSchedules} />
                  </div>
                  <Separator />
                </>
              ) : (adultFee !== null || spot.childFee !== null || spot.seniorFee !== null) && (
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

            </div>

            {spot.amenities.length > 0 && (
              <section id="amenities" aria-label="Amenities" className="scroll-mt-32 bg-white rounded-2xl border border-stone-100 p-5">
                <h2 className="flex items-center gap-2.5 font-bold text-stone-900 mb-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"><CheckCircle2 className="h-4 w-4" /></span>Amenities
                </h2>
                <div className="flex flex-wrap gap-2">
                  {spot.amenities.map((a: SpotAmenityItem) => (
                    <Badge key={a.id} variant="outline" className="rounded-full px-3 py-1.5 text-sm border-stone-200">{a.name}</Badge>
                  ))}
                </div>
              </section>
            )}

            {spot.images.length > 0 && (
              <section id="gallery" aria-label="More Photos" className="scroll-mt-32 bg-white rounded-2xl border border-stone-100 p-5">
                <ImageGallery
                  title={<><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"><Images className="h-4 w-4" /></span>More Photos</>}
                  layout="sidebar"
                  images={spot.images}
                  spotName={spot.name}
                  maxVisible={6}
                />
              </section>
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
