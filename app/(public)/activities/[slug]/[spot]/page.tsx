import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { DetailCover } from "@/components/shared/detail-cover"
import { SectionTabs } from "@/components/shared/section-tabs"
import Image from "next/image"
import { ArrowRight } from "lucide-react"
import { getPublicOfferingDetail, getPublicOfferingsForActivity } from "@/lib/services/activity-offerings.service"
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
  { key: "whatToExpect", label: "What to Expect" },
  { key: "suitableFor", label: "Suitable For" },
  { key: "bestTimeToVisit", label: "Best Time to Visit" },
  { key: "whatToBring", label: "What to Bring" },
  { key: "accessInfo", label: "Entrance / Access Information" },
  { key: "safetyReminders", label: "Safety Reminders" },
] as const

const card = "rounded-2xl border border-stone-100 bg-white shadow-md shadow-stone-900/5"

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
  const tabs = [
    { href: "#overview", label: "Overview" },
    { href: "#location", label: "Location & Contact" },
    ...(others.length ? [{ href: "#others", label: "Other Tourist Spots" }] : []),
  ]

  return (
    <div className="min-h-screen bg-[#fbf7f0]">
      <DetailCover
        photos={photos}
        name={`${o.activity.name} at ${o.spot.name}`}
        back={{ href: `/destinations/${o.spot.slug}#things-to-do`, label: o.spot.name }}
        fallback="linear-gradient(135deg,#7c3aedcc,#0ea5e999)"
        cta={
          <Link href={`/destinations/${o.spot.slug}`} className="inline-flex items-center gap-2 rounded-full bg-emerald-600 px-7 py-3.5 text-base font-semibold text-white shadow-xl shadow-black/30 ring-1 ring-white/20 transition-colors hover:bg-emerald-700">
            View Destination <ArrowRight className="h-5 w-5" />
          </Link>
        }
        title={o.activity.name}
      >
        <p className="mt-1 text-xl sm:text-2xl font-semibold text-white">at {o.spot.name}</p>
        {location && <p className="mt-1.5 text-sm sm:text-base text-white/90">{location}</p>}
      </DetailCover>

      <SectionTabs label="Activity sections" tabs={tabs} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div id="overview" className="scroll-mt-32 lg:col-span-2 space-y-4">
            <section className={`${card} p-5 sm:p-6`} aria-label="About this activity">
              <h2 className="text-lg font-semibold text-stone-900 mb-3">About This Activity</h2>
              <p className="text-stone-600 leading-relaxed whitespace-pre-line">{o.description || o.activity.description || `Enjoy ${o.activity.name.toLowerCase()} at ${o.spot.name}.`}</p>
            </section>
            {details.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {details.map((d) => (
                  <div key={d.key} className={`${card} p-5`}>
                    <h3 className="font-semibold text-emerald-800">{d.label}</h3>
                    <p className="mt-1 text-sm text-stone-600 whitespace-pre-line">{o[d.key]}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <aside id="location" className={`scroll-mt-32 space-y-4 p-5 sm:p-6 self-start ${card}`} aria-label="Location and contact">
            <h2 className="text-lg font-semibold text-stone-900">Location &amp; Contact</h2>
            <LocationMapPreview lat={o.spot.lat} lng={o.spot.lng} label={o.spot.name} />
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-100">View on Google Maps</a>
            <dl className="space-y-3 border-t border-stone-100 pt-4 text-sm">
              {location && <div><dt className="text-xs font-medium uppercase tracking-wide text-stone-400">Address</dt><dd className="text-stone-700">{location}</dd></div>}
              {o.spot.contactPhone && <div><dt className="text-xs font-medium uppercase tracking-wide text-stone-400">Phone</dt><dd><a href={`tel:${o.spot.contactPhone}`} className="text-stone-700 hover:text-emerald-700">{o.spot.contactPhone}</a></dd></div>}
            </dl>
            {o.spot.facebookUrl && <a href={o.spot.facebookUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm font-semibold text-stone-700 hover:border-emerald-300 hover:text-emerald-700">Visit Facebook Page</a>}
          </aside>
        </div>


        {others.length > 0 && (
          <section id="others" className={`scroll-mt-32 p-5 sm:p-6 ${card}`} aria-label={`Other tourist spots offering ${o.activity.name}`}>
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
                  <div key={x.id} className="flex flex-col overflow-hidden rounded-xl border border-stone-100 bg-white">
                    <Link href={`/activities/${o.activity.slug}/${x.spot.slug}`} className="relative block aspect-[16/10] bg-stone-100">
                      {photo && <Image src={photo} alt={x.spot.name} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />}
                    </Link>
                    <div className="flex flex-1 flex-col p-3">
                      <Link href={`/activities/${o.activity.slug}/${x.spot.slug}`} className="font-semibold text-stone-900 hover:text-emerald-700">{x.spot.name}</Link>
                      {x.spot.barangay && <p className="text-xs text-stone-500">Brgy. {x.spot.barangay}, Naawan</p>}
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
