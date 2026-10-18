import type { ReactNode } from "react"
import Image from "next/image"
import { Dancing_Script } from "next/font/google"
import { Heart } from "lucide-react"

const script = Dancing_Script({ subsets: ["latin"], weight: ["700"] })

/**
 * Photo banner for the public list pages — eyebrow, title, subtitle, and the
 * page's search/filters inside it (Revision Report v2 §9: Destinations, Dining,
 * Stay share one style).
 */
export function PageHero({
  image,
  eyebrow,
  title,
  subtitle,
  tagline,
  children,
}: {
  image: string | null
  eyebrow: string
  title: string
  subtitle: string
  /** Hand-lettered words on the right of the banner, e.g. "Naawan is Home" (v2 §9 concepts). */
  tagline?: string
  children?: ReactNode
}) {
  return (
    <section aria-label={title} className="relative overflow-hidden bg-emerald-950">
      <Image src={image ?? "/naawan-cover.jpg"} alt="" fill priority sizes="100vw" className="object-cover" />
      <div className="absolute inset-0 bg-gradient-to-r from-emerald-950/90 via-emerald-950/65 to-emerald-950/10" />
      {tagline && (
        <p aria-hidden className={`${script.className} absolute right-8 xl:right-16 top-1/2 hidden -translate-y-1/2 -rotate-6 text-right text-5xl xl:text-6xl leading-tight text-white lg:block [text-shadow:0_2px_12px_rgba(0,0,0,.35)]`}>
          {tagline.split(" is ").map((part, i) => <span key={i} className="block">{i === 1 ? `is ${part}` : part}</span>)}
          <Heart className="ml-auto mt-1 h-7 w-7 text-white/90" />
        </p>
      )}
      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
        <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-[0.3em] text-white/80">{eyebrow}</p>
        <h1 className="mt-3 max-w-2xl text-4xl sm:text-5xl font-bold leading-tight tracking-tight text-white">{title}</h1>
        <p className="mt-3 max-w-xl text-base sm:text-lg text-white/85">{subtitle}</p>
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
