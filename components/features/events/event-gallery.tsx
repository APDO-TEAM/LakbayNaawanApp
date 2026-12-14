"use client"

import { useState } from "react"
import Image from "@/components/shared/safe-image"
import { Maximize2 } from "lucide-react"
import { ImageCarousel, PhotoLightbox } from "@/components/shared/image-carousel"
import { cn } from "@/lib/utils"

/**
 * Event images (#266, #381): the system's carousel (#313) — Previous / Next beside the photo, slide
 * indicators, thumbnails and full-screen viewing — with every image shown whole, never cropped.
 */
export function EventGallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0)
  const [full, setFull] = useState(false)
  const n = images.length
  if (!n) return null
  const slides = images.map((url, i) => ({ id: `${i}-${url}`, url, alt: `${title} — image ${i + 1}` }))
  return (
    <section aria-label="Event images" className="space-y-3 rounded-2xl border border-stone-200 bg-white p-3 sm:p-4">
      <div className="relative">
        <ImageCarousel images={slides} alt={title} index={index} onIndex={setIndex} frameClassName="aspect-[4/3] bg-[#F5F6F5]" sizes="(min-width:1024px) 55vw, 100vw" />
        <button type="button" onClick={() => setFull(true)} aria-label={`View ${title} image ${index + 1} full screen`}
          className={cn("absolute right-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black/75", n > 1 && "sm:right-[4.75rem]")}>
          <Maximize2 className="h-3.5 w-3.5" />View full screen
        </button>
      </div>
      {n > 1 && (
        <ul aria-label="Event image thumbnails" className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {images.map((url, i) => (
            <li key={url}>
              <button type="button" onClick={() => setIndex(i)} aria-label={`Show image ${i + 1}`} aria-current={i === index ? "true" : undefined}
                className={cn("relative block aspect-[4/3] w-full overflow-hidden rounded-xl border-2 bg-[#F5F6F5]", i === index ? "border-[#115C35]" : "border-transparent opacity-80 hover:opacity-100")}>
                <Image src={url} alt="" fill sizes="120px" className="object-contain" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {full && <PhotoLightbox images={slides} index={index} alt={title} onIndex={setIndex} onClose={() => setFull(false)} />}
    </section>
  )
}
