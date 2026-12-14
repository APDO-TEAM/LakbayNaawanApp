import type { ReactNode } from "react"
import Image from "@/components/shared/safe-image"
import { Dancing_Script } from "next/font/google"
import { Heart } from "lucide-react"
import { PalmFrond, BroadLeaf } from "@/components/features/home/decor"

const script = Dancing_Script({ subsets: ["latin"], weight: ["700"] })

/**
 * Photo banner for the public list pages — eyebrow, title, subtitle, a
 * hand-lettered tagline, leaves, and the page's search/filters, fading into
 * the page background (Revision Report v2 §9: Destinations, Dining, Stay).
 */
export function PageHero({
  image,
  imagePosition,
  eyebrow,
  title,
  subtitle,
  tagline,
  fadeTo = "#fbf7f0",
  scriptTitle,
  children,
}: {
  image: string | null
  /** CSS object-position for the cover, e.g. "center 70%" to keep a building's sign in view. */
  imagePosition?: string
  eyebrow: string
  title: string
  subtitle?: string
  /** Script lines on the right, e.g. ["Naawan", "is Home"] or ["Good Food", "Good Mood"]. */
  tagline?: string[]
  /** Page background color the bottom of the banner fades into. */
  fadeTo?: string
  /** Hand-lettered second line of the title with a green underline, e.g. "Naawan" (Revision Report v3 §2.2–2.4). */
  scriptTitle?: string
  children?: ReactNode
}) {
  return (
    <section aria-label={scriptTitle ? `${title} ${scriptTitle}` : title} className="relative overflow-hidden bg-emerald-950">
      <Image src={image ?? "/naawan-cover.jpg"} alt="" fill priority sizes="100vw" quality={90} className="object-cover" style={imagePosition ? { objectPosition: imagePosition } : undefined} />
      <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/35 to-black/10" />
      <div className="absolute inset-x-0 bottom-0 h-24" style={{ background: `linear-gradient(to bottom, transparent, ${fadeTo})` }} />
      <PalmFrond className="pointer-events-none absolute -left-16 -bottom-10 h-72 w-72 text-emerald-700/70 rotate-[20deg]" />
      <BroadLeaf className="pointer-events-none absolute -left-10 top-10 h-40 w-32 text-emerald-600/50 -rotate-[30deg]" />
      <PalmFrond flip className="pointer-events-none absolute -right-20 -bottom-16 h-72 w-72 text-emerald-700/50 hidden lg:block" />
      {tagline && (
        <p aria-hidden className={`${script.className} absolute right-8 xl:right-20 top-10 hidden -rotate-6 text-right text-5xl xl:text-6xl leading-[1.05] text-white lg:block [text-shadow:0_2px_12px_rgba(0,0,0,.4)]`}>
          {tagline.map((line) => <span key={line} className="block">{line}</span>)}
          <Heart className="ml-auto mt-1 h-7 w-7 text-white/90" />
        </p>
      )}
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-10 pb-14 sm:pt-12 sm:pb-16">
        <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.3em] text-white/85">{eyebrow}</p>
        <h1 className="mt-3 max-w-2xl text-4xl sm:text-5xl font-bold leading-tight tracking-tight text-white">
          {title}
          {scriptTitle && (
            <span className={`${script.className} relative mt-1 mb-4 block w-fit text-5xl sm:text-7xl font-bold leading-none tracking-normal`}>
              {scriptTitle}
              <svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden className="absolute -bottom-3 left-0 h-4 w-full text-emerald-500">
                <path d="M2 14 C80 2 200 2 298 10" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
              </svg>
            </span>
          )}
        </h1>
        {subtitle && <p className="mt-3 max-w-xl text-base sm:text-lg text-white/90">{subtitle}</p>}
        {children && <div className="mt-6">{children}</div>}
      </div>
    </section>
  )
}

/** A view-results bar: "N places in Naawan" on the left, sort/view controls on the right. */
export function ResultsBar({ count, children }: { count: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm font-medium text-stone-700">{count}</p>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  )
}
