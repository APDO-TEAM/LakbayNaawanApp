"use client"

import { ArrowRight, CheckCircle2, History } from "lucide-react"
import { cn } from "@/lib/utils"

export type PlanMode = "auto" | "custom"

const OPTIONS: { mode: PlanMode; badge: string; title: string; desc: string; points: string[]; cta: string }[] = [
  {
    mode: "auto",
    badge: "Recommended",
    title: "Automated Itinerary",
    desc: "Tell us your preferences and budget, and we'll create the best Naawan itinerary for you.",
    points: ["AI-powered recommendations", "Optimized route and schedule", "Estimated budget and travel guide"],
    cta: "Generate My Itinerary",
  },
  {
    mode: "custom",
    badge: "Flexible",
    title: "Create Your Own Itinerary",
    desc: "Manually select destinations, dining, accommodations, and activities to build your own itinerary from scratch.",
    points: ["Choose your preferred destinations", "Set your own schedule", "Add dining, stay, and activities"],
    cta: "Create My Itinerary",
  },
]

/** "How would you like to plan your Naawan trip?" — the two-choice entry (Revision Report v3 §4.1). */
export function PlanChoice({ onChoose, savedDraft, onResume }: { onChoose: (mode: PlanMode) => void; savedDraft?: { name: string; savedAt: string } | null; onResume?: () => void }) {
  return (
    <section aria-label="Choose how to plan" className="space-y-6">
      {/* Over the Naawan sunset (Revision Report v4 §3) */}
      <div className="text-center text-white [text-shadow:0_2px_12px_rgba(0,0,0,.35)]">
        <p className="text-xs sm:text-base font-medium uppercase tracking-[0.35em] text-white/90">Plan · Explore · Experience</p>
        <h1 className="mx-auto mt-3 max-w-3xl text-3xl sm:text-5xl lg:text-6xl font-bold leading-tight">
          How would you like to plan your <span className="text-emerald-200">Naawan</span> trip?
        </h1>
        <p className="mt-3 text-base sm:text-xl text-white/95">Choose the option that fits your travel style.</p>
      </div>
      <div className="mx-auto grid max-w-5xl gap-5 md:grid-cols-2">
        {OPTIONS.map((o) => {
          const auto = o.mode === "auto"
          return (
            <article key={o.mode} aria-label={o.title}
              className="flex flex-col rounded-3xl bg-white/95 p-6 sm:p-8 shadow-2xl shadow-black/20 backdrop-blur-sm">
              <span className={cn("w-fit rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider", auto ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800")}>{o.badge}</span>
              <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-stone-900">{o.title}</h2>
              <p className="mt-2 text-stone-600">{o.desc}</p>
              <span className={cn("mt-4 h-0.5 w-14 rounded-full", auto ? "bg-emerald-600" : "bg-amber-500")} />
              <ul className="mt-4 space-y-2">
                {o.points.map((pt) => (
                  <li key={pt} className="flex items-center gap-2.5 text-stone-700">
                    <CheckCircle2 className={cn("h-5 w-5 shrink-0", auto ? "fill-emerald-700 text-white" : "fill-amber-500 text-white")} />{pt}
                  </li>
                ))}
              </ul>
              <button type="button" onClick={() => onChoose(o.mode)}
                className={cn("mt-6 inline-flex items-center justify-center gap-2 rounded-2xl px-6 py-3.5 text-lg font-semibold transition-colors",
                  auto ? "bg-emerald-800 text-white hover:bg-emerald-900" : "border-2 border-emerald-800 bg-white text-emerald-800 hover:bg-emerald-50")}>
                {o.cta}<ArrowRight className="h-5 w-5" />
              </button>
            </article>
          )
        })}
      </div>
      {savedDraft && onResume && (
        <div className="mx-auto flex w-fit flex-col sm:flex-row items-center justify-center gap-2 rounded-2xl bg-white/90 px-4 py-2 text-sm text-stone-700">
          <History className="h-4 w-4 text-emerald-700" />
          You have a saved draft: <strong>{savedDraft.name}</strong> ({savedDraft.savedAt})
          <button type="button" onClick={onResume} className="font-semibold text-emerald-700 hover:underline">Continue your saved draft →</button>
        </div>
      )}
    </section>
  )
}
