import Image from "@/components/shared/safe-image"
import { ArrowRight, Sparkles } from "lucide-react"
import { cn } from "@/lib/utils"

/** The Plan My Itinerary button's look, shared by the homepage link and the Itinerary page button (#272) */
export const PLAN_BUTTON_CLASS =
  "mt-8 inline-flex h-[60px] items-center gap-3 rounded-2xl bg-[#115C35] px-8 text-lg font-bold text-white shadow-xl shadow-black/25 transition hover:bg-[#0d4a2a] focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 [text-shadow:none] sm:px-10"

export function PlanButtonLabel() {
  return <><Sparkles aria-hidden className="h-5 w-5" />Plan My Itinerary<ArrowRight aria-hidden className="h-5 w-5" /></>
}

/**
 * The Naawan sunset hero (#272), the same on the Homepage and the Itinerary page: background, title
 * with the decorative NAAWAN word (#277), description and Plan My Itinerary, at the same size and position. The
 * hero sits in the middle of the screen below the navigation; the homepage adds its search (`top`) and
 * its numbers, scroll arrow and feedback button (`bottom`) around it without moving it.
 */
export function PlanHero({ action, top, bottom, overlayNav = false, children }: {
  action: React.ReactNode
  top?: React.ReactNode
  bottom?: React.ReactNode
  /** The navigation floats over the hero (homepage); otherwise the hero starts below it */
  overlayNav?: boolean
  children?: React.ReactNode
}) {
  return (
    <section aria-label="Plan your Naawan trip"
      className={cn("relative isolate flex flex-col overflow-hidden text-white", overlayNav ? "min-h-[100svh] pt-16" : "min-h-[calc(100svh-4rem)]")}>
      <Image src="/itinerary-sunset.jpg" alt="" fill priority sizes="100vw" quality={85} className="-z-10 object-cover" />
      <div aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-b from-black/45 via-black/15 to-black/40" />

      {/* #309: the hero content sits slightly above the middle (same on the Itinerary page) */}
      <div className="grid flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[0.6fr_auto_1fr]">
        <div className="self-start">{top}</div>
        <div className="mx-auto flex w-full max-w-5xl flex-col items-center px-4 py-6 text-center [text-shadow:0_2px_14px_rgba(0,0,0,.35)]">
          <p className="flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.35em] text-white/90 sm:text-sm">
            <span aria-hidden className="hidden h-px w-14 bg-emerald-400 sm:block" />Plan · Explore · Experience<span aria-hidden className="hidden h-px w-14 bg-emerald-400 sm:block" />
          </p>
          <h1 className="mt-4 text-[1.85rem] font-bold leading-tight sm:text-6xl lg:text-7xl">
            {/* The decorative NAAWAN word (#277), from the "Naawan is Home" artwork */}
            Plan your{" "}<span className="sr-only">Naawan</span>
            <Image src="/naawan-wordmark.png" alt="" aria-hidden width={582} height={130} priority
              className="inline-block h-[0.95em] w-auto align-[-0.14em] drop-shadow-[0_3px_10px_rgba(0,0,0,.35)]" />
            {" "}trip
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-white/95 sm:text-xl">Pick a ready-made itinerary or choose your own tourist spots — we&apos;ll handle the route, schedule, and costs.</p>
          {action}
        </div>
        <div className="self-end">{bottom}</div>
      </div>
      {children}
    </section>
  )
}
