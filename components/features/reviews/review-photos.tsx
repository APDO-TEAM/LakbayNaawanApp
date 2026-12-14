"use client"

import { useState } from "react"
import Image from "@/components/shared/safe-image"
import { PhotoLightbox } from "@/components/features/destinations/image-gallery"
import { cn } from "@/lib/utils"

/** A review's own photos; renders nothing when there are none (Revision Report v3 §9.4). */
export function ReviewPhotos({ urls, alt = "Review photo", size = "md" }: { urls: string[] | null | undefined; alt?: string; size?: "sm" | "md" }) {
  const [open, setOpen] = useState<number | null>(null)
  if (!urls?.length) return null
  const images = urls.map((url, i) => ({ id: `${i}-${url}`, url, alt: `${alt} ${i + 1}` }))
  return (
    <>
      <ul aria-label="Review photos" className="mt-2 flex flex-wrap gap-2">
        {images.map((img, i) => (
          <li key={img.id}>
            <button type="button" onClick={() => setOpen(i)} aria-label={`Open ${img.alt}`}
              className={cn("relative block overflow-hidden rounded-lg border border-stone-200 bg-stone-100", size === "sm" ? "h-12 w-12" : "h-20 w-20")}>
              <Image src={img.url} alt={img.alt} fill sizes="80px" className="object-cover" />
            </button>
          </li>
        ))}
      </ul>
      {open !== null && <PhotoLightbox images={images} index={open} alt={alt} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  )
}
