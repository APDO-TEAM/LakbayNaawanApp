"use client"

import { useState } from "react"
import Image from "@/components/shared/safe-image"
import { ZoomIn, ArrowRight } from "lucide-react"
import { PhotoLightbox } from "@/components/shared/image-carousel"

// #313: one viewer for the whole system
export { PhotoLightbox }

export interface GalleryImage {
  id: string
  url: string
  alt?: string | null
  /** Shown in the full-screen viewer, e.g. the tourist spot a photo was taken at (#147). */
  caption?: string | null
}

interface ImageGalleryProps {
  images: GalleryImage[]
  spotName: string
  /** Show only this many thumbnails, with "+N" and a View All Photos button for the rest. */
  maxVisible?: number
  /** "strip": one row of small thumbnails (6, or 3 in a sidebar); "grid": the larger grid. */
  layout?: "grid" | "strip" | "sidebar"
  /** Renders a header with this title and View All Photos on the right (concept "More Photos"). */
  title?: React.ReactNode
}

export function ImageGallery({ images, spotName, maxVisible, layout = "grid", title }: ImageGalleryProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null)

  if (images.length === 0) return null

  const visible = maxVisible ? images.slice(0, maxVisible) : images
  const hidden = images.length - visible.length
  const gridCls =
    layout === "strip" ? "grid-cols-3 sm:grid-cols-6"
    : layout === "sidebar" ? "grid-cols-3"
    : visible.length === 1 ? "grid-cols-1" : visible.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"
  const viewAll = (
    <button type="button" onClick={() => setLightboxIdx(0)} className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline">
      View All Photos{title ? "" : ` (${images.length})`}<ArrowRight className="h-4 w-4" />
    </button>
  )

  return (
    <>
      {title && (
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900">{title}</h2>
          {viewAll}
        </div>
      )}
      {/* Grid */}
      <div className={`grid gap-2 ${gridCls}`}>
        {visible.map((img: GalleryImage, idx: number) => (
          <button
            key={img.id}
            onClick={() => setLightboxIdx(idx)}
            className="group relative aspect-[4/3] rounded-lg overflow-hidden bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
          >
            <Image
              src={img.url}
              alt={img.alt ?? spotName}
              fill
              className="object-cover group-hover:scale-105 transition-transform duration-300"
              sizes="(max-width: 640px) 50vw, 33vw"
            />
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors duration-200 flex items-center justify-center">
              <ZoomIn className="h-6 w-6 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
            {hidden > 0 && idx === visible.length - 1 && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-lg font-bold text-white">+{hidden}</span>
            )}
          </button>
        ))}
      </div>
      {!title && hidden > 0 && <div className="mt-3">{viewAll}</div>}

      {lightboxIdx !== null && (
        <PhotoLightbox images={images} index={lightboxIdx} alt={spotName} onIndex={setLightboxIdx} onClose={() => setLightboxIdx(null)} />
      )}
    </>
  )
}
