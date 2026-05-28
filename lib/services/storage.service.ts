import { writeFile, mkdir, unlink } from "fs/promises"
import { existsSync } from "fs"
import path from "path"
import { validateUploadedImage, generateSafeFilename } from "@/lib/security/sanitize"

const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads", "tourist-spots")

export interface UploadResult {
  url: string
  filename: string
}

export async function uploadImage(file: File): Promise<UploadResult> {
  // Delegate all validation to the hardened sanitize helper
  validateUploadedImage(file)

  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true })
  }

  const filename = generateSafeFilename(file.type)
  const filepath = path.join(UPLOAD_DIR, filename)

  // Prevent path traversal (redundant but safe)
  const resolved = path.resolve(filepath)
  if (!resolved.startsWith(path.resolve(UPLOAD_DIR))) {
    throw new Error("Invalid upload path.")
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  await writeFile(filepath, buffer)

  return {
    url: `/uploads/tourist-spots/${filename}`,
    filename,
  }
}

export async function deleteImage(url: string): Promise<void> {
  if (!url.startsWith("/uploads/")) return
  const filepath = path.join(process.cwd(), "public", url)

  // Prevent path traversal
  const resolved = path.resolve(filepath)
  const publicDir = path.resolve(path.join(process.cwd(), "public"))
  if (!resolved.startsWith(publicDir)) return

  try {
    await unlink(filepath)
  } catch {
    // File may already be missing — not fatal
  }
}
