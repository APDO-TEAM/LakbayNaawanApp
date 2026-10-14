import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Milestone, Bus, Clock, Banknote, MapPin, ArrowRight, ExternalLink, Ticket } from "lucide-react"
import { getTravelGuides } from "@/lib/services/travel-guides.service"
import { EmptyState } from "@/components/shared/empty-state"

export const metadata: Metadata = {
  title: "Getting to Naawan",
  description: "Step-by-step travel guides from major Philippine cities to Naawan, Misamis Oriental.",
}

export const dynamic = "force-dynamic"

type GuideItem = Awaited<ReturnType<typeof getTravelGuides>>[number]
type StepItem = GuideItem["steps"][number]

interface TravelGuidePageProps {
  searchParams: Promise<{ city?: string; option?: string }>
}

export default async function TravelGuidePage({ searchParams }: TravelGuidePageProps) {
  const params = await searchParams
  const guides = await getTravelGuides()

  // Cities in display order, de-duplicated — each may have multiple travel options.
  const cities = [...new Set(guides.map((g) => g.originCity))]
  const activeCity = params.city && cities.some((c) => c.toLowerCase() === params.city!.toLowerCase())
    ? cities.find((c) => c.toLowerCase() === params.city!.toLowerCase())!
    : cities[0]

  const optionsForCity = guides.filter((g) => g.originCity === activeCity)
  const activeGuide = params.option
    ? optionsForCity.find((g) => g.id === params.option)
    : optionsForCity[0]

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-white border-b border-stone-100">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100">
              <Milestone className="h-5 w-5 text-sky-600" />
            </div>
            <h1 className="text-4xl sm:text-5xl font-bold text-stone-900 tracking-tight">
              Getting to Naawan
            </h1>
          </div>
          <p className="text-base sm:text-lg text-stone-600 mt-2">
            Step-by-step directions to the Naawan Bus Terminal from major Philippine cities.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 py-10">
        {guides.length === 0 ? (
          <EmptyState
            icon={Milestone}
            title="No travel guides available yet"
            description="Check back soon for directions from major cities."
          />
        ) : (
          <>
            {/* City tabs */}
            <p className="text-sm font-semibold text-stone-700 mb-2">Where are you coming from?</p>
            <div className="flex flex-wrap gap-2 mb-4">
              {cities.map((city) => (
                <Link
                  key={city}
                  href={`/travel-guide?city=${encodeURIComponent(city)}`}
                  className={`rounded-full px-4 py-2 text-sm font-semibold border transition-colors ${
                    activeCity === city
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-stone-600 border-stone-200 hover:border-emerald-300"
                  }`}
                >
                  {city}
                </Link>
              ))}
            </div>

            {/* Travel-option tabs — only shown when this city has more than one route */}
            {optionsForCity.length > 1 && (
              <div className="flex flex-wrap gap-2 mb-8">
                {optionsForCity.map((guide: GuideItem) => (
                  <Link
                    key={guide.id}
                    href={`/travel-guide?city=${encodeURIComponent(activeCity)}&option=${guide.id}`}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors ${
                      activeGuide?.id === guide.id
                        ? "bg-sky-600 text-white border-sky-600"
                        : "bg-white text-stone-500 border-stone-200 hover:border-sky-300"
                    }`}
                  >
                    {guide.label}
                  </Link>
                ))}
              </div>
            )}

            {activeGuide && (
              <div className="space-y-6">
                {activeGuide.mapImageUrl && (
                  <div className="relative h-56 sm:h-72 rounded-2xl overflow-hidden bg-stone-100">
                    <Image src={activeGuide.mapImageUrl} alt={`Route map from ${activeGuide.originCity}`} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 768px" />
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3 mb-1">
                    <h2 className="text-lg font-semibold text-stone-900">
                      From {activeGuide.originCity} to Naawan
                      {optionsForCity.length > 1 && (
                        <span className="text-stone-400 font-normal"> — {activeGuide.label}</span>
                      )}
                    </h2>
                    {activeGuide.googleMapsUrl && (
                      <a
                        href={activeGuide.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <MapPin className="h-3.5 w-3.5" />
                        View Route / View on Map
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  <p className="text-sm text-stone-500 mb-6">
                    Final destination: Naawan Bus Terminal, Naawan, Misamis Oriental.
                  </p>

                  {activeGuide.steps.length === 0 ? (
                    <p className="text-sm text-stone-400">Step-by-step directions are being prepared for this route.</p>
                  ) : (
                    <ol className="space-y-5">
                      {activeGuide.steps.map((step: StepItem, idx: number) => (
                        <li key={step.id} className="flex gap-4">
                          <div className="flex flex-col items-center">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-700">
                              {idx + 1}
                            </span>
                            <div className="w-px flex-1 bg-stone-200 mt-2" />
                          </div>
                          <div className="pb-2">
                            <p className="font-semibold text-stone-900">{step.title}</p>
                            {(step.fromLocation || step.toLocation) && (
                              <p className="flex items-center gap-1.5 text-sm text-stone-700 mt-1 font-medium">
                                {step.fromLocation}
                                {step.fromLocation && step.toLocation && <ArrowRight className="h-3.5 w-3.5 text-stone-400" />}
                                {step.toLocation}
                              </p>
                            )}
                            {step.transferPoint && (
                              <p className="text-xs text-stone-500 mt-0.5">via {step.transferPoint}</p>
                            )}
                            <p className="text-sm text-stone-600 mt-1 whitespace-pre-line">{step.description}</p>
                            <div className="flex flex-wrap gap-3 mt-2 text-xs text-stone-500">
                              {step.transportType && (
                                <span className="flex items-center gap-1">
                                  <Bus className="h-3.5 w-3.5" />
                                  {step.transportType}
                                </span>
                              )}
                              {step.estimatedDuration && (
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" />
                                  Estimated Duration: {step.estimatedDuration}
                                </span>
                              )}
                              {step.estimatedFare && (
                                <span className="flex items-center gap-1">
                                  <Banknote className="h-3.5 w-3.5" />
                                  Estimated Fare: {step.estimatedFare}
                                </span>
                              )}
                              {step.bookingUrl && (
                                <a
                                  href={step.bookingUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-1 text-emerald-700 font-semibold hover:underline"
                                >
                                  <Ticket className="h-3.5 w-3.5" />
                                  Book / Learn more
                                </a>
                              )}
                            </div>
                          </div>
                        </li>
                      ))}
                      <li className="flex gap-4">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100">
                          <MapPin className="h-4 w-4 text-emerald-700" />
                        </span>
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-emerald-700">Final Destination</p>
                          <p className="font-semibold text-stone-900">Naawan Bus Terminal</p>
                          <p className="text-sm text-stone-500">Naawan, Misamis Oriental</p>
                        </div>
                      </li>
                    </ol>
                  )}

                  {activeGuide.notes?.trim() && (
                    <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4">
                      <p className="text-sm font-semibold text-amber-800 mb-2">Important Travel Notes</p>
                      <ul className="list-disc pl-5 space-y-1 text-sm text-amber-900">
                        {activeGuide.notes.split("\n").map((n) => n.trim()).filter(Boolean).map((n, i) => (
                          <li key={i}>{n}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {activeGuide.steps.length > 0 && (
                    <p className="text-xs text-stone-400 mt-6 border-t border-stone-100 pt-4">
                      Durations and fares are estimates and may change — please confirm with the operator before your trip.
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 text-sm text-stone-500 bg-white rounded-2xl border border-stone-100 p-4">
                  <MapPin className="h-4 w-4 text-emerald-600 shrink-0" />
                  Once you arrive, check our{" "}
                  <Link href="/destinations" className="text-emerald-700 font-semibold hover:underline">
                    Destinations
                  </Link>{" "}
                  or build an{" "}
                  <Link href="/itinerary" className="text-emerald-700 font-semibold hover:underline">
                    Itinerary
                  </Link>{" "}
                  for your stay.
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
