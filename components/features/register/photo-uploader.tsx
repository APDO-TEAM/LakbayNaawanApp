"use client"

import { useState } from "react"
import Image from "@/components/shared/safe-image"
import { ImagePlus, Loader2, X } from "lucide-react"
import { uploadApplicationPhotoAction } from "@/app/(public)/register/actions"

interface PhotoUploaderProps {
  id: string
  value: string[]
  onChange: (urls: string[]) => void
  max: number
  label: string
  /** Defaults to the registration upload; reviews pass their own. */
  upload?: (fd: FormData) => Promise<{ success: true; data: { url: string } } | { success: false; error: string }>
  /** Line under the grid. */
  hint?: string
  /** Badge the first photo as the cover (listings, not reviews). */
  cover?: boolean
}

/** Multi-photo picker for the public registration form: uploads each file, shows thumbnails, allows removal. */
export function PhotoUploader({ id, value, onChange, max, label, upload = uploadApplicationPhotoAction, hint, cover = true }: PhotoUploaderProps) {
  const [uploading, setUploading] = useState(0)
  const [error, setError] = useState<string | null>(null)

  async function handleFiles(files: FileList | null) {
    if (!files?.length) return
    setError(null)
    const room = max - value.length
    const picked = Array.from(files).slice(0, room)
    if (files.length > room) setError(`You can upload up to ${max} photos.`)
    setUploading(picked.length)
    const urls = [...value]
    for (const file of picked) {
      const fd = new FormData()
      fd.append("file", file)
      const result = await upload(fd)
      if (result.success) urls.push(result.data.url)
      else setError(result.error)
      setUploading((n) => n - 1)
    }
    onChange(urls)
  }

  return (
    <div className="space-y-2">
      {error && <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
        {value.map((url, i) => (
          <div key={url} className="relative aspect-square overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
            <Image src={url} alt={`${label} ${i + 1}`} fill sizes="160px" className="object-cover" />
            {cover && i === 0 && (
              <span className="absolute left-1 top-1 rounded-md bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">Cover</span>
            )}
            <button
              type="button"
              aria-label={`Remove ${label.toLowerCase()} ${i + 1}`}
              onClick={() => onChange(value.filter((u) => u !== url))}
              className="absolute right-1 top-1 rounded-full bg-black/60 p-1 text-white hover:bg-black/80"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ))}
        {value.length < max && (
          <label
            htmlFor={id}
            className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 text-stone-500 hover:border-emerald-400"
          >
            {uploading > 0 ? <Loader2 className="h-5 w-5 animate-spin" /> : <ImagePlus className="h-5 w-5" />}
            <span className="text-xs font-medium">{uploading > 0 ? "Uploading…" : "Add photos"}</span>
            <input
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              disabled={uploading > 0}
              onChange={(e) => {
                void handleFiles(e.target.files)
                e.target.value = ""
              }}
            />
          </label>
        )}
      </div>
      <p className="text-xs text-stone-400">{hint ?? `JPG, PNG, or WebP · up to ${max} photos · the first photo is the cover.`}</p>
    </div>
  )
}
