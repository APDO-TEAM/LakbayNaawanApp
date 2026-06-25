import path from "path"
import { randomUUID } from "crypto"

const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"])
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"])
const MAX_SIZE_BYTES = 25 * 1024 * 1024 // 25 MB
const MAX_FILENAME_LENGTH = 255

/**
 * Validate and sanitize an uploaded image File.
 * Throws a descriptive Error on any validation failure.
 */
export function validateUploadedImage(file: File): void {
  // Check MIME type (from Content-Type header)
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      `Invalid file type: "${file.type}". Only JPEG, PNG, and WebP images are allowed.`
    )
  }

  // Check file size
  if (file.size > MAX_SIZE_BYTES) {
    throw new Error(`File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum allowed is 25 MB.`)
  }

  if (file.size === 0) {
    throw new Error("File is empty.")
  }

  // Validate original filename extension (belt-and-suspenders)
  const originalExt = path.extname(file.name).toLowerCase()
  if (!ALLOWED_EXTENSIONS.has(originalExt)) {
    throw new Error(
      `Invalid file extension: "${originalExt}". Only .jpg, .png, and .webp are allowed.`
    )
  }

  // Prevent path traversal in filename
  const basename = path.basename(file.name)
  if (basename !== file.name || basename.includes("..") || basename.includes("/")) {
    throw new Error("Invalid filename.")
  }

  // Length check
  if (file.name.length > MAX_FILENAME_LENGTH) {
    throw new Error("Filename is too long.")
  }
}

/**
 * Generate a safe, random filename preserving the extension.
 */
export function generateSafeFilename(mimeType: string): string {
  const ext = mimeType === "image/webp" ? "webp" : mimeType === "image/png" ? "png" : "jpg"
  return `${randomUUID()}.${ext}`
}

/**
 * Strip potentially dangerous characters from a text input.
 * For display purposes — does NOT replace server-side Zod validation.
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/<[^>]*>/g, "") // strip HTML tags
    .replace(/[<>&"'`]/g, "") // strip common XSS characters
    .trim()
}
