"use client"

import { useEffect, useRef, useState } from "react"
import Image from "@/components/shared/safe-image"
import { ChevronLeft, ChevronRight, X } from "lucide-react"
import { cn } from "@/lib/utils"

export interface CarouselImage {
  id: string
  url: string
  alt?: string | null
  /** Shown above the photo, e.g. the tourist spot a photo was taken at (#147). */
  caption?: string | null
}

/** Beyond this many photos the dots would crowd the row, so only the counter is shown */
const MAX_DOTS = 15

/**
 * The one image viewer of the whole system (#313): a carousel with the previous / next buttons beside the
 * photo (never on top of it), slide indicators and a counter under it, swipe on touch screens and the
 * arrow keys. The photo is shown whole (object-contain). Used inline (e.g. a details panel) and full
 * screen (PhotoLightbox) on the public website, Admin and Manager pages.
 */
export function ImageCarousel({ images, alt, index, onIndex, tone = "light", frameClassName, sizes = "(max-width: 768px) 100vw, 70vw", keyboard = false }: {
  images: CarouselImage[]
  alt: string
  index: number
  onIndex: (i: number) => void
  /** "dark" for the full-screen viewer */
  tone?: "light" | "dark"
  /** Size of the photo frame, e.g. "aspect-[16/9]" or "h-[70vh]" */
  frameClassName?: string
  sizes?: string
  /** Listen to the ← / → keys (the full-screen viewer) */
  keyboard?: boolean
}) {
  const n = images.length
  const go = (d: number) => onIndex((index + d + n) % n)
  const touch = useRef<number | null>(null)

  useEffect(() => {
    if (!keyboard || n < 2) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") onIndex((index - 1 + n) % n)
      if (e.key === "ArrowRight") onIndex((index + 1) % n)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [keyboard, index, n, onIndex])

  if (!n) return null
  const dark = tone === "dark"
  const img = images[index]
  const arrow = cn(
    "flex h-10 w-10 sm:h-12 sm:w-12 shrink-0 items-center justify-center rounded-full border transition focus:outline-none focus-visible:ring-2",
    dark ? "border-white/25 bg-white/10 text-white hover:bg-white/20 focus-visible:ring-white" : "border-stone-200 bg-white text-stone-700 shadow-sm hover:bg-stone-50 focus-visible:ring-emerald-500",
  )

  return (
    <div role="region" aria-roledescription="carousel" aria-label={`${alt} photos`} className="flex w-full flex-col items-center gap-3">
      <div className="flex w-full items-center gap-2 sm:gap-4">
        {n > 1 && (
          <button type="button" onClick={(e) => { e.stopPropagation(); go(-1) }} aria-label="Previous photo" className={cn(arrow, "hidden sm:flex")}>
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}
        <div
          className={cn("relative min-w-0 flex-1 overflow-hidden rounded-2xl", dark ? "bg-black/40" : "bg-stone-100", frameClassName ?? "aspect-[4/3]")}
          onClick={(e) => e.stopPropagation()}
          onTouchStart={(e) => { touch.current = e.touches[0].clientX }}
          onTouchEnd={(e) => {
            if (touch.current == null || n < 2) return
            const dx = e.changedTouches[0].clientX - touch.current
            touch.current = null
            if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1)
          }}
        >
          <Image key={img.url} src={img.url} alt={img.alt ?? `${alt} photo ${index + 1}`} fill sizes={sizes} quality={90} className="object-contain" />
        </div>
        {n > 1 && (
          <button type="button" onClick={(e) => { e.stopPropagation(); go(1) }} aria-label="Next photo" className={cn(arrow, "hidden sm:flex")}>
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {n > 1 && (
        <div className="flex max-w-full items-center gap-2 sm:gap-3" onClick={(e) => e.stopPropagation()}>
          {/* Phones: the arrows sit with the indicators, under the photo */}
          <button type="button" onClick={() => go(-1)} aria-label="Previous photo" className={cn(arrow, "h-9 w-9 sm:hidden")}><ChevronLeft className="h-5 w-5" /></button>
          {n <= MAX_DOTS && (
            <div role="group" aria-label="Slide indicators" className="flex flex-nowrap items-center justify-center gap-1.5 sm:gap-2">
              {images.map((im, i) => (
                <button key={im.id} type="button" onClick={() => onIndex(i)} aria-label={`Go to photo ${i + 1}`} aria-current={i === index ? "true" : undefined}
                  className={cn("h-2 shrink-0 rounded-full transition-all sm:h-2.5", i === index ? (dark ? "w-5 bg-white sm:w-6" : "w-5 bg-emerald-600 sm:w-6") : (dark ? "w-2 bg-white/40 hover:bg-white/70 sm:w-2.5" : "w-2 bg-stone-300 hover:bg-stone-400 sm:w-2.5"))} />
              ))}
            </div>
          )}
          <span aria-label="Photo position" className={cn("whitespace-nowrap text-sm font-medium tabular-nums", dark ? "text-white/80" : "text-stone-500")}>{index + 1} / {n}</span>
          <button type="button" onClick={() => go(1)} aria-label="Next photo" className={cn(arrow, "h-9 w-9 sm:hidden")}><ChevronRight className="h-5 w-5" /></button>
        </div>
      )}
    </div>
  )
}

/** Full-screen viewer: the carousel on a dark backdrop, with Close (and Escape) at the top right. */
export function PhotoLightbox({ images, index, alt, onIndex, onClose }: {
  images: CarouselImage[]
  index: number
  alt: string
  onIndex: (i: number) => void
  onClose: () => void
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose() }
    window.addEventListener("keydown", onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow }
  }, [onClose])

  const caption = images[index]?.caption
  return (
    <div role="dialog" aria-modal="true" aria-label="Photo viewer" className="fixed inset-0 z-[9999] flex flex-col bg-stone-950" onClick={onClose}>
      <div className="flex items-center justify-between gap-3 px-4 pt-4 sm:px-6">
        <p className="min-w-0 truncate text-sm font-semibold text-white/90">{caption ?? alt}</p>
        <button type="button" onClick={onClose} aria-label="Close photo viewer"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="flex flex-1 items-center justify-center px-3 pb-6 sm:px-6">
        <div className="w-full max-w-6xl">
          <ImageCarousel images={images} alt={alt} index={index} onIndex={onIndex} tone="dark" keyboard frameClassName="h-[62vh] sm:h-[72vh]" sizes="100vw" />
        </div>
      </div>
    </div>
  )
}

/** Thumbnails that open the viewer — for photo previews in Admin and Manager pages. */
export function PhotoThumbs({ urls, alt, className, thumbClassName = "aspect-square" }: { urls: string[]; alt: string; className?: string; thumbClassName?: string }) {
  const [open, setOpen] = useState<number | null>(null)
  if (!urls.length) return null
  const images = urls.map((url, i) => ({ id: `${i}-${url}`, url, alt: `${alt} photo ${i + 1}` }))
  return (
    <>
      <ul aria-label={`${alt} photos`} className={className ?? "grid grid-cols-3 gap-2 sm:grid-cols-4"}>
        {images.map((im, i) => (
          <li key={im.id}>
            <button type="button" onClick={() => setOpen(i)} aria-label={`View ${im.alt}`}
              className={cn("relative block w-full overflow-hidden rounded-xl border border-stone-200 bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500", thumbClassName)}>
              <Image src={im.url} alt={im.alt} fill sizes="160px" className="object-cover transition-transform hover:scale-105" />
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <PhotoLightbox images={images} index={open} alt={alt} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}
