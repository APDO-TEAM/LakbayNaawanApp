import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Clock, DoorOpen, Lightbulb } from "lucide-react"
import { DetailCover } from "@/components/shared/detail-cover"
import { SectionTabs } from "@/components/shared/section-tabs"
import { getPublicThingToDo, offeringName } from "@/lib/services/activity-offerings.service"
import { LocationMapPreview } from "@/components/features/accommodations/location-map-preview"

interface PageProps {
  params: Promise<{ slug: string; id: string }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, id } = await params
  const o = await getPublicThingToDo(slug, id)
  if (!o) return { title: "Activity Not Found" }
  const photo = o.photoUrls[0] ?? o.spot.coverImage
  return { title: `${offeringName(o)} at ${o.spot.name}`, description: o.description ?? undefined, openGraph: { images: photo ? [{ url: photo }] : [] } }
}

const card = "rounded-2xl border border-stone-100 bg-white shadow-md shadow-stone-900/5"

/** One approved Thing to Do of a published tourist spot (#246): what its manager entered. */
export default async function ThingToDoPage({ params }: PageProps) {
  const { slug, id } = await params
  const o = await getPublicThingToDo(slug, id)
  if (!o) notFound()
  const name = offeringName(o)
  const photos = o.photoUrls.length ? o.photoUrls : [o.photoUrl ?? o.activity?.coverImage ?? o.spot.coverImage].filter((u): u is string => !!u)
  const location = o.spot.barangay ? `Brgy. ${o.spot.barangay}, Naawan, Misamis Oriental` : o.spot.address
  const mapsUrl = o.spot.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${o.spot.lat},${o.spot.lng}`
  // Older records kept What to Bring / Safety Reminders separately; they read as Visitor Tips
  const tips = o.visitorTips ?? ([o.whatToBring, o.safetyReminders].filter(Boolean).join("\n") || null)
  const details = [
    { label: "Entrance / Access Information", value: o.accessInfo, icon: DoorOpen },
    { label: "Best Time to Visit", value: o.bestTimeToVisit, icon: Clock },
    { label: "Visitor Tips", value: tips, icon: Lightbulb },
  ].filter((d) => d.value?.trim())

  return (
    <div className="min-h-screen bg-[#fbf7f0]">
      <DetailCover photos={photos} name={`${name} at ${o.spot.name}`} back={{ href: `/destinations/${o.spot.slug}#things-to-do`, label: o.spot.name }}
        fallback="linear-gradient(135deg,#047857cc,#0ea5e999)" title={name}>
        <p className="mt-1 text-xl sm:text-2xl font-semibold text-white">at {o.spot.name}</p>
        {location && <p className="mt-1.5 text-sm sm:text-base text-white/90">{location}</p>}
      </DetailCover>

      <SectionTabs label="Activity sections" tabs={[{ href: "#overview", label: "Overview" }, { href: "#location", label: "Location & Contact" }]} />

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div id="overview" className="scroll-mt-32 lg:col-span-2 space-y-4">
            <section className={`${card} p-5 sm:p-6`} aria-label="About this activity">
              <h2 className="text-lg font-semibold text-stone-900 mb-3">About This Activity</h2>
              <p className="text-stone-600 leading-relaxed whitespace-pre-line">{o.description || `Enjoy ${name.toLowerCase()} at ${o.spot.name}.`}</p>
            </section>
            {details.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {details.map((d) => (
                  <div key={d.label} className={`${card} p-5`}>
                    <h3 className="flex items-center gap-2 font-semibold text-emerald-800"><d.icon className="h-4 w-4" />{d.label}</h3>
                    <p className="mt-1 text-sm text-stone-600 whitespace-pre-line">{d.value}</p>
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
      </div>
    </div>
  )
}
