import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { MapPin, ArrowRight, Phone, Globe, ChevronRight, FileText, Search, Users, Clock, ShoppingBag, DoorOpen, ShieldCheck, Images } from "lucide-react"
import { getPublicOfferingDetail, getPublicOfferingsForActivity } from "@/lib/services/activity-offerings.service"
import { ActivityIcon } from "@/components/shared/activity-icon"
import { ImageGallery } from "@/components/features/destinations/image-gallery"
import { LocationMapPreview } from "@/components/features/accommodations/location-map-preview"

interface PageProps {
  params: Promise<{ slug: string; spot: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, spot } = await params
  const o = await getPublicOfferingDetail(slug, spot)
  if (!o) return { title: "Activity Not Found" }
  return {
    title: `${o.activity.name} at ${o.spot.name}`,
    description: o.description ?? o.activity.description ?? undefined,
    openGraph: { images: (o.photoUrls[0] ?? o.spot.coverImage) ? [{ url: (o.photoUrls[0] ?? o.spot.coverImage)! }] : [] },
  }
}

const DETAILS = [
  { key: "whatToExpect", label: "What to Expect", icon: Search },
  { key: "suitableFor", label: "Suitable For", icon: Users },
  { key: "bestTimeToVisit", label: "Best Time to Visit", icon: Clock },
  { key: "whatToBring", label: "What to Bring", icon: ShoppingBag },
  { key: "accessInfo", label: "Entrance / Access Information", icon: DoorOpen },
  { key: "safetyReminders", label: "Safety Reminders", icon: ShieldCheck },
] as const

/** "Swimming at BEAT Naawan Resort" — what the manager entered for this activity at this spot (Revision Report v2 §5.3/5.4). */
export default async function ActivityAtSpotPage({ params }: PageProps) {
  const { slug, spot } = await params
  const o = await getPublicOfferingDetail(slug, spot)
  if (!o) notFound()
  const others = (await getPublicOfferingsForActivity(o.activity.id)).filter((x) => x.spot.id !== o.spot.id)

  const photos = o.photoUrls.length ? o.photoUrls : [o.photoUrl ?? o.activity.coverImage ?? o.spot.coverImage].filter((u): u is string => !!u)
  const location = o.spot.barangay ? `Brgy. ${o.spot.barangay}, Naawan, Misamis Oriental` : o.spot.address
  const mapsUrl = o.spot.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${o.spot.lat},${o.spot.lng}`
  const details = DETAILS.filter((d) => o[d.key]?.trim())

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-stone-500">
          <Link href="/" className="hover:text-stone-800">Home</Link><ChevronRight className="h-3.5 w-3.5" />
          <Link href="/activities" className="hover:text-stone-800">Activities</Link><ChevronRight className="h-3.5 w-3.5" />
          <Link href={`/activities/${o.activity.slug}`} className="hover:text-stone-800">{o.activity.name}</Link><ChevronRight className="h-3.5 w-3.5" />
          <span className="text-stone-800">{o.spot.name}</span>
        </nav>

        {/* Photo mosaic */}
        {photos.length > 0 && (
          <div className={`grid gap-2 overflow-hidden rounded-2xl ${photos.length > 1 ? "grid-cols-1 sm:grid-cols-[2fr_1fr_1fr] sm:grid-rows-2 h-72 sm:h-96" : "h-72 sm:h-96"}`}>
            <div className="relative sm:row-span-2 h-full min-h-48">
              <Image src={photos[0]} alt={`${o.activity.name} at ${o.spot.name}`} fill priority sizes="(max-width: 640px) 100vw, 60vw" className="object-cover" />
            </div>
            {photos.slice(1, 5).map((url, i) => (
              <div key={url} className="relative hidden sm:block">
                <Image src={url} alt={`${o.activity.name} at ${o.spot.name} photo ${i + 2}`} fill sizes="20vw" className="object-cover" />
                {i === 3 && photos.length > 5 && (
                  <a href="#gallery" className="absolute inset-0 flex items-center justify-center bg-black/50 text-sm font-semibold text-white">+{photos.length - 5} Photos</a>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Title */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-stone-200 bg-white text-sky-600"><ActivityIcon icon={o.activity.icon} className="h-7 w-7" /></span>
            <div>
              <h1 className="text-3xl sm:text-4xl font-bold text-stone-900">{o.activity.name}</h1>
              <p className="text-lg font-medium text-stone-700">at {o.spot.name}</p>
              {location && <p className="mt-1 flex items-center gap-1 text-sm text-stone-500"><MapPin className="h-4 w-4" />{location}</p>}
            </div>
          </div>
          <Link href={`/destinations/${o.spot.slug}`} className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700">
            View Destination <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <section className="rounded-2xl border border-stone-100 bg-white p-5" aria-label="About this activity">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900 mb-2"><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"><FileText className="h-4 w-4" /></span>About This Activity</h2>
              <p className="text-stone-600 leading-relaxed whitespace-pre-line">{o.description || o.activity.description || `Enjoy ${o.activity.name.toLowerCase()} at ${o.spot.name}.`}</p>
            </section>
            {details.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {details.map((d) => (
                  <div key={d.key} className="flex gap-3 rounded-2xl border border-stone-100 bg-white p-4">
                    <d.icon className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
                    <div>
                      <h3 className="font-semibold text-stone-900">{d.label}</h3>
                      <p className="text-sm text-stone-600 whitespace-pre-line">{o[d.key]}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <aside className="space-y-3 rounded-2xl border border-stone-100 bg-white p-5 self-start" aria-label="Location and contact">
            <h2 className="font-semibold text-stone-900">Location &amp; Contact</h2>
            <LocationMapPreview lat={o.spot.lat} lng={o.spot.lng} label={o.spot.name} />
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"><MapPin className="h-4 w-4" />View on Google Maps</a>
            {location && <p className="flex items-start gap-2 text-sm text-stone-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />{location}</p>}
            {o.spot.contactPhone && <a href={`tel:${o.spot.contactPhone}`} className="flex items-center gap-2 text-sm text-stone-600 hover:text-emerald-700"><Phone className="h-4 w-4 text-stone-400" />{o.spot.contactPhone}</a>}
            {o.spot.facebookUrl && <a href={o.spot.facebookUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100"><Globe className="h-4 w-4" />Visit Facebook Page</a>}
          </aside>
        </div>

        {photos.length > 1 && (
          <section id="gallery" className="rounded-2xl border border-stone-100 bg-white p-5 scroll-mt-20" aria-label="More photos">
            <ImageGallery
              title={<><span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600 text-white"><Images className="h-4 w-4" /></span>More Photos</>}
              layout="strip"
              images={photos.map((url, i) => ({ id: `${o.id}-${i}`, url, alt: `${o.activity.name} at ${o.spot.name} ${i + 1}` }))}
              spotName={o.spot.name}
              maxVisible={6}
            />
          </section>
        )}

        {others.length > 0 && (
          <section className="rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5" aria-label={`Other tourist spots offering ${o.activity.name}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-lg font-semibold text-stone-900">Other Tourist Spots Offering {o.activity.name}</h2>
                <p className="text-sm text-stone-500">Discover more destinations in Naawan where you can also enjoy this activity.</p>
              </div>
              <Link href={`/activities/${o.activity.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">View All <ArrowRight className="h-4 w-4" /></Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {others.slice(0, 3).map((x) => {
                const photo = x.photoUrls[0] ?? x.photoUrl ?? x.spot.coverImage
                return (
                  <div key={x.id} className="flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white">
                    <Link href={`/activities/${o.activity.slug}/${x.spot.slug}`} className="relative block h-36 bg-stone-100">
                      {photo && <Image src={photo} alt={x.spot.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />}
                    </Link>
                    <div className="flex flex-1 flex-col p-3">
                      <Link href={`/activities/${o.activity.slug}/${x.spot.slug}`} className="font-semibold text-stone-900 hover:text-emerald-700">{x.spot.name}</Link>
                      {x.spot.barangay && <p className="flex items-center gap-1 text-xs text-stone-500"><MapPin className="h-3 w-3" />Brgy. {x.spot.barangay}, Naawan</p>}
                      <p className="mt-1 text-sm text-stone-600 line-clamp-2">{x.description || x.spot.shortDesc}</p>
                      <Link href={`/destinations/${x.spot.slug}`} className="mt-3 inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">View Destination <ArrowRight className="h-4 w-4" /></Link>
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}
