import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Milestone, Bus, Clock, Banknote, MapPin } from "lucide-react"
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
  searchParams: Promise<{ city?: string }>
}

export default async function TravelGuidePage({ searchParams }: TravelGuidePageProps) {
  const params = await searchParams
  const guides = await getTravelGuides()
  const activeGuide = params.city
    ? guides.find((g) => g.originCity.toLowerCase() === params.city!.toLowerCase())
    : guides[0]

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
            <div className="flex flex-wrap gap-2 mb-8">
              {guides.map((guide: GuideItem) => (
                <Link
                  key={guide.id}
                  href={`/travel-guide?city=${encodeURIComponent(guide.originCity)}`}
                  className={`rounded-full px-4 py-2 text-sm font-semibold border transition-colors ${
                    activeGuide?.id === guide.id
                      ? "bg-emerald-600 text-white border-emerald-600"
                      : "bg-white text-stone-600 border-stone-200 hover:border-emerald-300"
                  }`}
                >
                  {guide.originCity}
                </Link>
              ))}
            </div>

            {activeGuide && (
              <div className="space-y-6">
                {activeGuide.mapImageUrl && (
                  <div className="relative h-56 sm:h-72 rounded-2xl overflow-hidden bg-stone-100">
                    <Image src={activeGuide.mapImageUrl} alt={`Route map from ${activeGuide.originCity}`} fill className="object-cover" sizes="(max-width: 1024px) 100vw, 768px" />
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
                  <h2 className="text-lg font-semibold text-stone-900 mb-1">
                    From {activeGuide.originCity} to Naawan
                  </h2>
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
                            {idx < activeGuide.steps.length - 1 && <div className="w-px flex-1 bg-stone-200 mt-2" />}
                          </div>
                          <div className="pb-2">
                            <p className="font-semibold text-stone-900">{step.title}</p>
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
                                  {step.estimatedDuration}
                                </span>
                              )}
                              {step.estimatedFare && (
                                <span className="flex items-center gap-1">
                                  <Banknote className="h-3.5 w-3.5" />
                                  {step.estimatedFare}
                                </span>
                              )}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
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
