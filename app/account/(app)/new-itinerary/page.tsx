import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight, Map, MapPinned, PlusCircle, Sparkles } from "lucide-react"
import { AccountPageHeader } from "@/components/features/tourist/account-ui"

export const metadata: Metadata = { title: "New Itinerary — Tourist Account" }

// The existing itinerary planner, opened on one of its two methods; plans can be saved to My Plans (#177 §5)
const METHODS = [
  { href: "/itinerary?start=theme", icon: Sparkles, title: "Ready-Made Theme", desc: "Choose a travel theme — beach escape, nature trip, food trip and more — and get a complete plan within your budget.", cta: "Choose a Theme" },
  { href: "/itinerary?start=spots", icon: MapPinned, title: "Choose My Tourist Spots", desc: "Pick the tourist spots you want to visit and let the planner arrange your days, routes and estimated costs.", cta: "Select My Spots" },
]

export default function NewItineraryPage() {
  return (
    <div>
      <AccountPageHeader icon={PlusCircle} title="Plan My Itinerary" description="Create a personalized travel plan for your Naawan adventure." />
      <div className="grid gap-5 md:grid-cols-2">
        {METHODS.map((m) => (
          <article key={m.title} aria-label={m.title} className="flex flex-col items-center rounded-3xl border border-stone-200 bg-white p-6 text-center shadow-sm sm:p-8">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><m.icon className="h-8 w-8" /></span>
            <h2 className="mt-4 text-xl font-bold text-stone-900">{m.title}</h2>
            <p className="mt-2 flex-1 text-sm text-stone-600">{m.desc}</p>
            <Link href={m.href} className="mt-5 inline-flex h-11 items-center gap-2 rounded-xl bg-emerald-700 px-6 text-sm font-semibold text-white hover:bg-emerald-800">{m.cta}<ArrowRight className="h-4 w-4" /></Link>
          </article>
        ))}
      </div>
      <p className="mt-5 flex items-center gap-2 text-sm text-stone-500"><Map className="h-4 w-4" />When your plan is ready, use <span className="font-semibold text-stone-700">Save to My Plans</span> to keep it in your account.</p>
    </div>
  )
}
