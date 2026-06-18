import { validateUploadedImage } from "@/lib/security/sanitize"

const CLOUD_NAME = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME!
const UPLOAD_PRESET = process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET!

export interface UploadResult {
  url: string
  filename: string
}

export async function uploadImage(file: File): Promise<UploadResult> {
  validateUploadedImage(file)

  const fd = new FormData()
  fd.append("file", file)
  fd.append("upload_preset", UPLOAD_PRESET)
  fd.append("folder", "laag-naawan")

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
    { method: "POST", body: fd }
  )

  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: { message?: string } }
    throw new Error(err?.error?.message ?? "Cloudinary upload failed.")
  }

  const data = await res.json() as { secure_url: string; public_id: string }

  return {
    url: data.secure_url,
    filename: data.public_id,
  }
}

export async function deleteImage(url: string): Promise<void> {
  // Cloudinary deletion requires signed requests (API secret) — skip silently for now.
  // Images remain in Cloudinary but are unlinked from the DB.
  if (!url || url.startsWith("/uploads/")) return
}
