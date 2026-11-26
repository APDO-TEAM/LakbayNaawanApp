"use client"

import { useState } from "react"
import Image from "next/image"
import { Maximize2 } from "lucide-react"
import { PhotoLightbox } from "@/components/shared/image-carousel"
import { cn } from "@/lib/utils"

/**
 * Event images (#266): the primary image large, the others as thumbnails. Any image opens full screen,
 * shown whole (never cropped), with a close button, previous / next and the arrow and Escape keys.
 */
export function EventGallery({ images, title }: { images: string[]; title: string }) {
  const [index, setIndex] = useState(0)
  const [full, setFull] = useState(false)
  const n = images.length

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
        // #313: the same carousel viewer as everywhere else
        <PhotoLightbox images={images.map((url, i) => ({ id: `${i}-${url}`, url, alt: `${title} — image ${i + 1}` }))} index={index} alt={title} onIndex={setIndex} onClose={() => setFull(false)} />
      )}
    </div>
  )
}
