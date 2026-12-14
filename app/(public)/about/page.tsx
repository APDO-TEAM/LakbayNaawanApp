import type { Metadata } from "next"
import Link from "next/link"
import Image from "@/components/shared/safe-image"
import { MapPin, Users, CalendarDays, Leaf, ArrowRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"

export const metadata: Metadata = {
  title: "About Naawan Tourism",
  description: "Learn about the Municipality of Naawan, Misamis Oriental and the LakbayNaawan tourism platform.",
}

const MISSION_POINTS = [
  { icon: MapPin, title: "Promote Naawan's Destinations", desc: "Showcase the natural, cultural, and heritage treasures of Naawan to local and international visitors." },
  { icon: Users, title: "Empower Local Communities", desc: "Support local guides, businesses, and communities through responsible and sustainable tourism." },
  { icon: CalendarDays, title: "Simplify Trip Planning", desc: "Provide tourists with an intelligent itinerary builder and real-time destination information." },
  { icon: Leaf, title: "Protect the Environment", desc: "Promote eco-tourism practices that preserve Naawan's natural resources for future generations." },
]

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-stone-50">
      {/* Hero */}
      <div className="relative overflow-hidden bg-emerald-950 py-16 sm:py-24">
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-emerald-500/10 blur-3xl" />
        </div>
        <div className="relative z-10 mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 mx-auto mb-5">
            <Image src="/naawan-logo.png" alt="Naawan" width={40} height={40} className="rounded-xl object-contain" />
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold text-white mb-4">About LakbayNaawan</h1>
          <p className="text-emerald-200/80 text-base sm:text-lg max-w-2xl mx-auto leading-relaxed">
            The official digital tourism platform of the Municipality of Naawan, Misamis Oriental, Philippines.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-12">
        {/* About Naawan */}
        <section>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 mb-4">About the Municipality</h2>
          <div className="prose prose-stone max-w-none space-y-4 text-stone-600 leading-relaxed">
            <p>
              Naawan is a municipality in the province of Misamis Oriental, located along the northern coast of Mindanao,
              Philippines. Established in 1948, Naawan is known for its pristine beaches, lush mountains, rich cultural
              heritage, and warm, hospitable people.
            </p>
            <p>
              Bordered by Macajalar Bay to the north, Naawan offers a unique blend of coastal and highland experiences —
              from white sand beaches ideal for swimming and snorkeling, to forested mountain trails with panoramic views
              of the bay and Cagayan de Oro City.
            </p>
            <p>
              The municipality is home to diverse cultural and natural landmarks including centuries-old heritage
              churches, natural springs, eco-farms, and coastal sanctuaries that make it one of Misamis Oriental&apos;s
              most promising tourism destinations.
            </p>
          </div>
        </section>

        <Separator />

        {/* Platform purpose */}
        <section>
          <h2 className="text-2xl sm:text-3xl font-bold text-stone-900 mb-4">About LakbayNaawan</h2>
          <p className="text-stone-600 leading-relaxed mb-8">
            LakbayNaawan is a Tourism Information Management System developed to digitize and streamline
            tourism services in Naawan. It serves tourists, tourism officers, and destination managers through
            a unified platform for destination discovery, itinerary planning, visitor monitoring, and analytics.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {MISSION_POINTS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-stone-200 bg-white p-5 flex gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100">
                  <Icon className="h-5 w-5 text-emerald-600" />
                </div>
                <div>
                  <p className="font-semibold text-stone-900 mb-1">{title}</p>
                  <p className="text-sm text-stone-500 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <Separator />

        {/* CTA */}
        <section className="text-center">
          <h3 className="text-xl font-bold text-stone-900 mb-3">Start Exploring Naawan</h3>
          <p className="text-stone-500 mb-6">Discover destinations, plan your itinerary, and experience the best of Naawan.</p>
          <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-8 h-11">
            <Link href="/destinations">
              Browse Destinations
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        </section>
      </div>
    </div>
  )
}
