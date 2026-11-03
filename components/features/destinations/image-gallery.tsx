"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import { X, ChevronLeft, ChevronRight, ZoomIn, ArrowRight } from "lucide-react"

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

/** Full-screen photo viewer with arrows, counter and thumbnails (object-contain keeps the aspect ratio). */
export function PhotoLightbox({ images, index, alt, onIndex, onClose }: {
  images: GalleryImage[]
  index: number
  alt: string
  onIndex: (i: number) => void
  onClose: () => void
}) {
  const prev = () => onIndex((index - 1 + images.length) % images.length)
  const next = () => onIndex((index + 1) % images.length)

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") onIndex((index - 1 + images.length) % images.length)
      if (e.key === "ArrowRight") onIndex((index + 1) % images.length)
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [index, images.length, onIndex, onClose])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image lightbox"
      className="fixed inset-0 z-[9999] bg-black/90 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <button
        onClick={onClose}
        className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors z-10"
        aria-label="Close lightbox"
      >
        <X className="h-5 w-5" />
      </button>

      {images.length > 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); prev() }}
          className="absolute left-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors z-10"
          aria-label="Previous image"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}

      <div className="relative w-full max-w-5xl h-[75vh]" onClick={(e) => e.stopPropagation()}>
        <Image src={images[index].url} alt={images[index].alt ?? alt} fill className="object-contain" sizes="100vw" quality={90} priority />
      </div>

      {images.length > 1 && (
        <button
          onClick={(e) => { e.stopPropagation(); next() }}
          className="absolute right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white hover:bg-white/20 transition-colors z-10"
          aria-label="Next image"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}

      {images[index].caption && (
        <p className="absolute top-5 left-1/2 -translate-x-1/2 max-w-[70vw] truncate rounded-full bg-black/50 px-4 py-1.5 text-sm font-semibold text-white">
          {images[index].caption}
        </p>
      )}

      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 rounded-full bg-black/50 px-4 py-1.5 text-sm text-white font-medium">
        {index + 1} / {images.length}
      </div>

      {images.length > 1 && (
        <div className="absolute bottom-14 left-1/2 -translate-x-1/2 flex gap-2 overflow-x-auto max-w-xs sm:max-w-xl">
          {images.map((img: GalleryImage, idx: number) => (
            <button
              key={img.id}
              onClick={(e) => { e.stopPropagation(); onIndex(idx) }}
              aria-label={`Show photo ${idx + 1}`}
              className={`relative h-12 w-16 shrink-0 rounded-lg overflow-hidden border-2 transition-all ${
                idx === index ? "border-white opacity-100" : "border-transparent opacity-50 hover:opacity-75"
              }`}
            >
              <Image src={img.url} alt="" fill className="object-cover" sizes="64px" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
