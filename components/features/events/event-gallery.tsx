"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { ChevronLeft, ChevronRight, Maximize2, X } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Event images (#266): the primary image large, the others as thumbnails. Any image opens full screen,
 * shown whole (never cropped), with a close button, previous / next and the arrow and Escape keys.
 */
export function EventGallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0)
  const [full, setFull] = useState(false)
  const n = images.length
  const go = (d: number) => setIndex((i) => (i + d + n) % n)

  useEffect(() => {
    if (!full) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false)
      else if (e.key === "ArrowRight" && n > 1) go(1)
      else if (e.key === "ArrowLeft" && n > 1) go(-1)
    }
    document.addEventListener("keydown", onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow }
  })

  if (!n) return null
  return (
    <div className="space-y-3">
      <button type="button" onClick={() => setFull(true)} aria-label={`View ${title} image ${index + 1} full screen`}
        className="group relative block aspect-[4/3] w-full overflow-hidden rounded-3xl bg-stone-200 shadow-lg focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300">
        <Image src={images[index]} alt={`${title} — image ${index + 1}`} fill priority sizes="(min-width:1024px) 50vw, 100vw" className="object-cover transition-transform duration-300 group-hover:scale-[1.02]" />
        <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white"><Maximize2 className="h-3.5 w-3.5" />View full screen</span>
      </button>
      {n > 1 && (
        <ul aria-label="Event images" className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {images.map((url, i) => (
            <li key={url}>
              <button type="button" onClick={() => setIndex(i)} aria-label={`Show image ${i + 1}`} aria-current={i === index ? "true" : undefined}
                className={cn("relative block aspect-[4/3] w-full overflow-hidden rounded-xl border-2 bg-stone-100", i === index ? "border-emerald-600" : "border-transparent opacity-80 hover:opacity-100")}>
                <Image src={url} alt="" fill sizes="120px" className="object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {full && (
        <div role="dialog" aria-modal="true" aria-label={`${title} images`} className="fixed inset-0 z-[60] flex items-center justify-center bg-black/95" onClick={() => setFull(false)}>
          <button type="button" aria-label="Close full screen" onClick={() => setFull(false)} className="absolute right-4 top-4 z-10 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"><X className="h-6 w-6" /></button>
          <div className="relative h-[85vh] w-[94vw]" onClick={(e) => e.stopPropagation()}>
            <Image src={images[index]} alt={`${title} — image ${index + 1}`} fill sizes="100vw" quality={90} className="object-contain" />
          </div>
          {n > 1 && (
            <>
              <button type="button" aria-label="Previous image" onClick={(e) => { e.stopPropagation(); go(-1) }} className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"><ChevronLeft className="h-7 w-7" /></button>
              <button type="button" aria-label="Next image" onClick={(e) => { e.stopPropagation(); go(1) }} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-white/15 p-2.5 text-white hover:bg-white/25"><ChevronRight className="h-7 w-7" /></button>
              <p className="absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full bg-black/60 px-3 py-1 text-sm text-white">{index + 1} / {n}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
