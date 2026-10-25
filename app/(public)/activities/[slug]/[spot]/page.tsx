import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { DetailCover } from "@/components/shared/detail-cover"
import { SectionTabs } from "@/components/shared/section-tabs"
import Image from "next/image"
import { MapPin, ArrowRight, Phone, Globe, FileText, Search, Users, Clock, ShoppingBag, DoorOpen, ShieldCheck } from "lucide-react"
import { getPublicOfferingDetail, getPublicOfferingsForActivity } from "@/lib/services/activity-offerings.service"
import { ActivityIcon } from "@/components/shared/activity-icon"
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
  const tabs = [
    { href: "#overview", label: "Overview" },
    { href: "#location", label: "Location & Contact" },
    ...(others.length ? [{ href: "#others", label: "Other Tourist Spots" }] : []),
  ]

  return (
    <div className="min-h-screen bg-stone-50">
      <DetailCover
        photos={photos}
        name={`${o.activity.name} at ${o.spot.name}`}
        back={{ href: `/activities/${o.activity.slug}`, label: o.activity.name }}
        fallback="linear-gradient(135deg,#7c3aedcc,#0ea5e999)"
        action={
          <Link href={`/destinations/${o.spot.slug}`} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-emerald-700">
            View Destination <ArrowRight className="h-4 w-4" />
          </Link>
        }
        title={<span className="flex items-center gap-3"><ActivityIcon icon={o.activity.icon} className="h-8 w-8 sm:h-10 sm:w-10" />{o.activity.name}</span>}
      >
        <p className="mt-1 text-lg font-semibold text-white">at {o.spot.name}</p>
        {location && <p className="mt-1 flex items-center gap-1.5 text-sm sm:text-base text-white/95"><MapPin className="h-4 w-4" />{location}</p>}
      </DetailCover>

      <SectionTabs label="Activity sections" tabs={tabs} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div id="overview" className="scroll-mt-32 lg:col-span-2 space-y-4">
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

          <aside id="location" className="scroll-mt-32 space-y-3 rounded-2xl border border-stone-100 bg-white p-5 self-start" aria-label="Location and contact">
            <h2 className="font-semibold text-stone-900">Location &amp; Contact</h2>
            <LocationMapPreview lat={o.spot.lat} lng={o.spot.lng} label={o.spot.name} />
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"><MapPin className="h-4 w-4" />View on Google Maps</a>
            {location && <p className="flex items-start gap-2 text-sm text-stone-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" />{location}</p>}
            {o.spot.contactPhone && <a href={`tel:${o.spot.contactPhone}`} className="flex items-center gap-2 text-sm text-stone-600 hover:text-emerald-700"><Phone className="h-4 w-4 text-stone-400" />{o.spot.contactPhone}</a>}
            {o.spot.facebookUrl && <a href={o.spot.facebookUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-2 text-sm font-semibold text-sky-700 hover:bg-sky-100"><Globe className="h-4 w-4" />Visit Facebook Page</a>}
          </aside>
        </div>


        {others.length > 0 && (
          <section id="others" className="scroll-mt-32 rounded-2xl border border-emerald-100 bg-emerald-50/40 p-5" aria-label={`Other tourist spots offering ${o.activity.name}`}>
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
