import Image from "@/components/shared/safe-image"
import { Images } from "lucide-react"

/**
 * One large photo plus up to four thumbnails, the last one showing "+N More Photos"
 * linking to the page's full gallery (Revision Report v2 §5.3, §6.4, §6.5).
 */
export function PhotoMosaic({ photos, alt, galleryHref = "#gallery" }: { photos: string[]; alt: string; galleryHref?: string }) {
  if (photos.length === 0) return null
  const more = photos.length - 5
  return (
    <div className={`grid gap-2 overflow-hidden rounded-2xl ${photos.length > 1 ? "grid-cols-1 sm:grid-cols-[2fr_1fr_1fr] sm:grid-rows-2 h-64 sm:h-96" : "h-64 sm:h-96"}`}>
      <div className="relative sm:row-span-2 h-full min-h-48">
        <Image src={photos[0]} alt={alt} fill priority sizes="(max-width: 640px) 100vw, 60vw" className="object-cover" />
        <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-semibold text-white sm:hidden">1 / {photos.length}</span>
        {/* Phones show one photo; this opens the rest (#175) */}
        {photos.length > 1 && (
          <a href={galleryHref} className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white sm:hidden">
            <Images className="h-4 w-4" />View All Photos
          </a>
        )}
      </div>
      {photos.slice(1, 5).map((url, i) => (
        <div key={url} className="relative hidden sm:block">
          <Image src={url} alt={`${alt} photo ${i + 2}`} fill sizes="20vw" className="object-cover" />
          {i === 3 && more > 0 && (
            <a href={galleryHref} className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/55 text-sm font-semibold text-white">
              <Images className="h-5 w-5" />+{more} More Photos
            </a>
          )}
        </div>
      ))}
    </div>
  )
}
