"use client"

import { useRef, useState } from "react"
import Image from "next/image"
import { Dancing_Script } from "next/font/google"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { BackButton } from "@/components/shared/back-button"
import { PhotoLightbox, type GalleryImage } from "@/components/features/destinations/image-gallery"

const script = Dancing_Script({ subsets: ["latin"], weight: ["700"] })
const VISIBLE = 5

export type ActivityPhoto = { url: string; spotName: string }

/**
 * "Boating in Naawan" (#147): the Admin's activity cover is always the hero background.
 * Managers' activity photos from each tourist spot are a clickable carousel inside it,
 * each tied to its tourist spot; they never replace the cover.
 */
export function ActivityHero({ name, cover, photos }: { name: string; cover: string | null; photos: ActivityPhoto[] }) {
  const [viewer, setViewer] = useState<number | null>(null)
  const strip = useRef<HTMLUListElement>(null)
  const images: GalleryImage[] = photos.map((p, i) => ({ id: `${i}-${p.url}`, url: p.url, alt: `${name} at ${p.spotName}`, caption: p.spotName }))
  const shown = images.slice(0, VISIBLE)
  const more = images.length - VISIBLE
  const scroll = (d: number) => strip.current?.scrollBy({ left: d * 240, behavior: "smooth" })

  return (
    <section aria-label={`${name} in Naawan`} className="relative overflow-hidden bg-emerald-950">
      {cover ? (
        <Image src={cover} alt="" fill priority sizes="100vw" quality={90} className="object-cover" />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-800 to-sky-700" />
      )}
      <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-black/5" />
      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-[#fbf7f0]" />

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5 pb-10 sm:pb-12">
        <BackButton href="/activities" label="Activities" className="rounded-full border-white/70 px-5 shadow-md" />
        <p className="mt-6 sm:mt-8 text-[11px] sm:text-xs font-semibold uppercase tracking-[0.3em] text-white/85">Explore · Experience · Enjoy</p>
        <h1 className="mt-2 text-4xl sm:text-6xl font-bold leading-tight tracking-tight text-white [text-shadow:0_2px_12px_rgba(0,0,0,.35)]">
          {name}
          <span className={`${script.className} relative mt-1 mb-3 block w-fit text-5xl sm:text-7xl leading-none tracking-normal`}>
            in Naawan
            <svg viewBox="0 0 300 18" preserveAspectRatio="none" aria-hidden className="absolute -bottom-3 left-0 h-4 w-2/3 text-white">
              <path d="M2 14 C80 2 200 2 298 10" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" />
            </svg>
          </span>
        </h1>

        {images.length > 0 && (
          <div className="mt-8 flex items-center gap-2 sm:justify-center">
            {images.length > 2 && (
              <button type="button" onClick={() => scroll(-1)} aria-label="Previous photos"
                className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65">
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}
            <ul ref={strip} aria-label={`${name} photos from tourist spots`} className="flex min-w-0 gap-3 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none]">
              {shown.map((img, i) => (
                <li key={img.id} className="shrink-0">
                  <button type="button" onClick={() => setViewer(i)} aria-label={`Open photo ${i + 1} — ${img.caption}`}
                    className="relative block h-20 w-32 sm:h-24 sm:w-40 overflow-hidden rounded-xl border-2 border-white/80 shadow-lg transition hover:scale-[1.03] hover:border-white">
                    <Image src={img.url} alt={img.alt ?? ""} fill sizes="160px" className="object-cover" />
                  </button>
                </li>
              ))}
              {more > 0 && (
                <li className="shrink-0">
                  <button type="button" onClick={() => setViewer(VISIBLE)} aria-label={`View all ${images.length} photos`}
                    className="relative block h-20 w-32 sm:h-24 sm:w-40 overflow-hidden rounded-xl border-2 border-white/50 shadow-lg">
                    <Image src={images[VISIBLE].url} alt="" fill sizes="160px" className="object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-2xl font-bold text-white">+{more}</span>
                  </button>
                </li>
              )}
            </ul>
            {images.length > 2 && (
              <button type="button" onClick={() => scroll(1)} aria-label="More photos"
                className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm hover:bg-black/65">
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        )}
      </div>

      {viewer !== null && (
        <PhotoLightbox images={images} index={viewer} alt={name} onIndex={setViewer} onClose={() => setViewer(null)} />
      )}
    </section>
  )
}
