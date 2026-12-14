"use client"

import { useState, useTransition, useRef } from "react"
import { useRouter } from "next/navigation"
import Image from "@/components/shared/safe-image"
import { Upload, Trash2, Star, Loader2, ImagePlus, Link2, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  uploadDiningImageAction,
  deleteDiningImageAction,
  setDiningCoverImageAction,
  addDiningImageUrlAction,
} from "@/app/admin/(protected)/dining/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { toast, notify } from "@/components/shared/toast"

type DiningImageType = "GENERAL" | "MENU"

interface DiningImageManagerProps {
  diningId: string
  images: { id: string; url: string; alt: string | null; isCover: boolean; imageType: DiningImageType }[]
}

export function DiningImageManager({ diningId, images: initialImages }: DiningImageManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [error, setError] = useState<string | null>(null)
  const [urlInput, setUrlInput] = useState("")
  const [showUrlInput, setShowUrlInput] = useState(false)
  const [uploadingCount, setUploadingCount] = useState(0)
  const [activeType, setActiveType] = useState<DiningImageType>("GENERAL")
  const inputRef = useRef<HTMLInputElement>(null)

  const visibleImages = initialImages.filter((img) => img.imageType === activeType)

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? [])
    if (files.length === 0) return
    setError(null)
    setUploadingCount(files.length)

    startTransition(async () => {
      for (const file of files) {
        const fd = new FormData()
        fd.append("image", file)
        const result = await uploadDiningImageAction(diningId, fd, activeType)
        if (!result.success) {
          setError(result.error)
          break
        }
      }
      setUploadingCount(0)
      if (inputRef.current) inputRef.current.value = ""
      router.refresh()
    })
  }

  function handleAddUrl() {
    const url = urlInput.trim()
    if (!url) return
    try { new URL(url) } catch { setError("Please enter a valid URL."); return }
    setError(null)

    startTransition(async () => {
      const result = await addDiningImageUrlAction(diningId, url, activeType)
      if (!result.success) { toast.error(result.error);
        setError(result.error)
        return
      }
      toast.success("Added successfully.")
      setUrlInput("")
      setShowUrlInput(false)
      router.refresh()
    })
  }

  async function handleDelete(imageId: string, imageUrl: string) {
    if (!(await confirm({ title: "Delete this photo?", description: "It's removed from the listing and from storage. This can't be undone.", confirmLabel: "Delete Photo", tone: "danger" }))) return
    startTransition(async () => {
      notify(await deleteDiningImageAction(imageId, imageUrl), "Deleted successfully.")
      router.refresh()
    })
  }

  function handleSetCover(imageId: string) {
    startTransition(async () => {
      notify(await setDiningCoverImageAction(diningId, imageId), "Changes saved successfully.")
      router.refresh()
    })
  }

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div>
          <h2 className="font-semibold text-stone-900">Photos</h2>
          <p className="text-xs text-stone-500 mt-0.5">
            Upload files or add image URLs. Click a photo to set as cover.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="inline-flex rounded-xl border border-stone-200 p-1">
          <button
            type="button"
            onClick={() => setActiveType("GENERAL")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              activeType === "GENERAL" ? "bg-emerald-600 text-white" : "text-stone-500 hover:text-stone-700"
            }`}
          >
            General Photos
          </button>
          <button
            type="button"
            onClick={() => setActiveType("MENU")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              activeType === "MENU" ? "bg-amber-600 text-white" : "text-stone-500 hover:text-stone-700"
            }`}
          >
            Menu Photos
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => { setShowUrlInput(!showUrlInput); setError(null) }}
            disabled={isPending}
          >
            <Link2 className="mr-2 h-4 w-4" />
            Add URL
          </Button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={handleUpload}
            disabled={isPending}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl"
            onClick={() => inputRef.current?.click()}
            disabled={isPending}
          >
            {isPending && uploadingCount > 0 ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="mr-2 h-4 w-4" />
            )}
            {isPending && uploadingCount > 0 ? `Uploading ${uploadingCount}…` : activeType === "MENU" ? "Upload Menu Photos" : "Upload Photos"}
          </Button>
        </div>
      </div>

      {showUrlInput && (
        <div className="flex flex-wrap gap-2 mb-4">
          <Input
            placeholder="https://example.com/image.jpg"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAddUrl()}
            className="rounded-xl"
            disabled={isPending}
          />
          <Button
            type="button"
            size="sm"
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
            onClick={handleAddUrl}
            disabled={isPending || !urlInput.trim()}
          >
            Add
          </Button>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="rounded-xl shrink-0"
            onClick={() => { setShowUrlInput(false); setUrlInput("") }}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      {error && (
        <p className="text-sm text-red-600 mb-4 bg-red-50 border border-red-200 rounded-xl px-3 py-2">{error}</p>
      )}

      {visibleImages.length === 0 ? (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isPending}
          className="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-200 py-10 text-stone-400 hover:border-emerald-400 hover:text-emerald-600 transition-colors"
        >
          <Upload className="h-8 w-8" />
          <span className="text-sm font-medium">
            Click to upload {activeType === "MENU" ? "menu photos" : "photos"}
          </span>
          <span className="text-xs">JPEG, PNG, WebP — multiple files supported</span>
        </button>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {visibleImages.map((img) => (
            <div key={img.id} className="group relative rounded-xl overflow-hidden aspect-[4/3] bg-stone-100">
              <Image
                src={img.url}
                alt={img.alt ?? "Photo"}
                fill
                className="object-cover"
                sizes="(max-width: 640px) 50vw, 25vw"
              />
              {img.isCover && (
                <div className="absolute top-2 left-2 flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                  <Star className="h-2.5 w-2.5 fill-white" />
                  Cover
                </div>
              )}
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                {!img.isCover && (
                  <button
                    type="button"
                    onClick={() => handleSetCover(img.id)}
                    disabled={isPending}
                    className="rounded-lg bg-white/90 px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-white"
                  >
                    Set Cover
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(img.id, img.url)}
                  disabled={isPending}
                  className="rounded-lg bg-red-600/90 p-1 text-white hover:bg-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isPending}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-stone-200 aspect-[4/3] text-stone-400 hover:border-emerald-400 hover:text-emerald-600 transition-colors"
          >
            {isPending && uploadingCount > 0 ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Upload className="h-5 w-5" />
            )}
            <span className="text-xs">Add More</span>
          </button>
        </div>
      )}
    </div>
  )
}
