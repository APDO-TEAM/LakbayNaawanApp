"use client"

import { useState, type ReactNode } from "react"
import Image from "@/components/shared/safe-image"
import { ChevronLeft, ChevronRight, Images } from "lucide-react"
import { BackButton } from "@/components/shared/back-button"
import { PhotoLightbox, type GalleryImage } from "@/components/features/destinations/image-gallery"
import { cn } from "@/lib/utils"

const THUMBS = 4

/**
 * The cover of every public detail page (Tourist Spot, Dining, Stay, Activity) and
 * its only photo gallery: arrows, thumbnails at the bottom-right, a 1 / N counter,
 * +N / View All Photos, and a full-screen viewer (Revision Report v3 §3.1–3.2).
 */
export function DetailCover({ photos, name, back, title, children, action, cta, fallback = "linear-gradient(135deg,#047857cc,#0284c788)" }: {
  photos: string[]
  /** Used for alt text and the section label. */
  name: string
  back: { href: string; label: string }
  title: ReactNode
  /** Location and meta rows under the title. */
  children?: ReactNode
  /** Shown at the upper-right, e.g. Share. */
  action?: ReactNode
  /** The page's main action, at the bottom-right level with the title, e.g. View Destination (#137). */
  cta?: ReactNode
  /** Background when there are no photos. */
  fallback?: string
}) {
  const [index, setIndex] = useState(0)
  const [viewer, setViewer] = useState<number | null>(null)
  // Photos smaller than the cover are shown at their own size over a soft blurred fill instead of
  // being stretched until they look blurry (#190)
  const [small, setSmall] = useState<Record<string, boolean>>({})
  const images: GalleryImage[] = photos.map((url, i) => ({ id: `${i}-${url}`, url, alt: `${name} photo ${i + 1}` }))
  const many = images.length > 1
  const step = (d: number) => setIndex((i) => (i + d + images.length) % images.length)
  const hidden = images.length - THUMBS

  return (
    <section aria-label={`${name} cover`} className="relative h-[340px] sm:h-[420px] lg:h-[480px] overflow-hidden bg-stone-900">
      {images.length > 0 ? (
        <button type="button" onClick={() => setViewer(index)} aria-label="Open photo full screen" className="absolute inset-0 cursor-zoom-in">
          {small[images[index].url] && (
            <Image src={images[index].url} alt="" aria-hidden fill sizes="64px" className="scale-110 object-cover blur-2xl brightness-75" />
          )}
          <Image key={images[index].url} src={images[index].url} alt={images[index].alt ?? name} fill priority sizes="100vw" quality={90}
            className={small[images[index].url] ? "object-contain" : "object-cover"}
            onLoad={(e) => {
              const img = e.currentTarget, url = images[index].url
              // The optimizer never enlarges a photo, so a small original stays small here
              const tooSmall = img.naturalWidth > 0 && img.naturalWidth < img.clientWidth * 0.6
              if (tooSmall !== !!small[url]) setSmall((m) => ({ ...m, [url]: tooSmall }))
            }} />
        </button>
      ) : (
        <div className="absolute inset-0" style={{ background: fallback }} />
      )}
      {/* Only a soft shadow for legibility — no black info box */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/35 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />

      <div className="pointer-events-none absolute inset-x-0 top-0">
        <div className="mx-auto flex max-w-7xl items-start justify-between gap-3 px-4 sm:px-6 lg:px-8 pt-4 [&>*]:pointer-events-auto">
          <BackButton href={back.href} label={back.label} className="rounded-full border-white/70 px-5 shadow-md" />
          {action}
        </div>
      </div>

      {many && (
        <>
          <button type="button" onClick={() => step(-1)} aria-label="Previous photo"
            className="absolute left-3 sm:left-5 top-[118px] sm:top-1/2 -translate-y-1/2 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 border-white/90 bg-black/30 text-white backdrop-blur-sm transition hover:bg-black/50">
            <ChevronLeft className="h-6 w-6" />
          </button>
          <button type="button" onClick={() => step(1)} aria-label="Next photo"
            className="absolute right-3 sm:right-5 top-[118px] sm:top-1/2 -translate-y-1/2 flex h-11 w-11 sm:h-12 sm:w-12 items-center justify-center rounded-full border-2 border-white/90 bg-black/30 text-white backdrop-blur-sm transition hover:bg-black/50">
            <ChevronRight className="h-6 w-6" />
          </button>
        </>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0">
        <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-4 px-4 sm:px-6 lg:px-8 pb-5 sm:pb-7">
          {/* The title doesn't take clicks, so clicking the photo behind it opens full screen */}
          <div className="min-w-0 max-w-2xl text-white [text-shadow:0_1px_8px_rgba(0,0,0,.45)] [&_a]:pointer-events-auto">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight">{title}</h1>
            {children}
          </div>
          {(many || cta) && (
            <div className="pointer-events-auto flex flex-col items-end gap-3">
            {cta}
            {many && (
            <div className="flex items-end gap-2">
              <ul aria-label="Photos" className="hidden md:flex gap-2">
                {images.slice(0, THUMBS).map((img, i) => (
                  <li key={img.id}>
                    <button type="button" onClick={() => setIndex(i)} aria-label={`Show photo ${i + 1}`} aria-current={i === index ? "true" : undefined}
                      className={cn("relative block h-16 w-24 lg:h-20 lg:w-28 overflow-hidden rounded-xl border-2 transition", i === index ? "border-white ring-2 ring-white/60" : "border-white/30 opacity-80 hover:opacity-100")}>
                      <Image src={img.url} alt="" fill sizes="112px" className="object-cover" />
                    </button>
                  </li>
                ))}
                {hidden > 0 && (
                  <li>
                    <button type="button" onClick={() => setViewer(THUMBS)} aria-label={`View all ${images.length} photos`}
                      className="relative block h-16 w-24 lg:h-20 lg:w-28 overflow-hidden rounded-xl border-2 border-white/30">
                      <Image src={images[THUMBS].url} alt="" fill sizes="112px" className="object-cover" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/55 text-xl font-bold text-white">+{hidden}</span>
                    </button>
                  </li>
                )}
              </ul>
              <button type="button" onClick={() => setViewer(index)}
                className="md:hidden inline-flex items-center gap-1.5 rounded-full bg-black/55 px-3 py-1.5 text-xs font-semibold text-white">
                <Images className="h-4 w-4" />View All Photos
              </button>
              <span aria-label="Photo position" className="rounded-full bg-black/55 px-3 py-1.5 text-sm font-semibold text-white tabular-nums">
                {index + 1} / {images.length}
              </span>
            </div>
            )}
            </div>
          )}
        </div>
      </div>

      {viewer !== null && (
        <PhotoLightbox images={images} index={viewer} alt={name} onIndex={(i) => { setViewer(i); setIndex(i) }} onClose={() => setViewer(null)} />
      )}
    </section>
  )
}
