import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { validateUploadedImage, generateSafeFilename, validateUploadedDocument, generateSafeDocumentFilename } from "@/lib/security/sanitize"

const BUCKET = process.env.SUPABASE_S3_BUCKET!
const PUBLIC_URL_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}`

// A separate, non-public bucket for business permits and other documents
// that must stay restricted to authorized tourism-office personnel — never
// the public image bucket above, which serves every object in it over a
// permanent public URL regardless of signing. Must be created as a
// *private* bucket in the Supabase dashboard; uploads fail clearly if this
// isn't configured rather than silently falling back to the public bucket.
const PRIVATE_BUCKET = process.env.SUPABASE_S3_PRIVATE_BUCKET

const s3 = new S3Client({
  endpoint: process.env.SUPABASE_S3_ENDPOINT!,
  region: process.env.SUPABASE_S3_REGION!,
  credentials: {
    accessKeyId: process.env.SUPABASE_S3_ACCESS_KEY_ID!,
    secretAccessKey: process.env.SUPABASE_S3_SECRET_ACCESS_KEY!,
  },
  forcePathStyle: true,
})

export interface UploadResult {
  url: string
  filename: string
}

export async function uploadImage(file: File): Promise<UploadResult> {
  validateUploadedImage(file)

  const filename = generateSafeFilename(file.type)
  const key = `uploads/${filename}`
  const buffer = Buffer.from(await file.arrayBuffer())

  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: key,
      Body: buffer,
      ContentType: file.type,
    })
  )

  return {
    url: `${PUBLIC_URL_BASE}/${key}`,
    filename: key,
  }
}

export async function deleteImage(url: string): Promise<void> {
  if (!url.startsWith(PUBLIC_URL_BASE)) return
  const key = url.slice(PUBLIC_URL_BASE.length + 1)

  try {
    await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }))
  } catch {
    // Object may already be missing — not fatal
  }
}

// ─── Private documents (business permits, etc.) ──────────────────────────────

/**
 * Uploads a document to the private bucket and returns its storage key —
 * never a URL. The key alone is meaningless to anyone without S3
 * credentials; callers must use getSignedDocumentUrl() to let an authorized
 * viewer download it, time-limited.
 */
export async function uploadPrivateDocument(file: File): Promise<{ key: string }> {
  if (!PRIVATE_BUCKET) {
    throw new Error(
      "Private document storage isn't configured (SUPABASE_S3_PRIVATE_BUCKET is unset). Create a private bucket in Supabase Storage and set that env var before accepting business permit uploads."
    )
  }

  validateUploadedDocument(file)

  const filename = generateSafeDocumentFilename(file.type)
  const key = `permits/${filename}`
  const buffer = Buffer.from(await file.arrayBuffer())

  await s3.send(
    new PutObjectCommand({
      Bucket: PRIVATE_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: file.type,
    })
  )

  return { key }
}

/** A signed URL valid for 10 minutes — long enough for an admin to open and review a permit, short enough to not be useful if leaked. */
export async function getSignedDocumentUrl(key: string): Promise<string> {
  if (!PRIVATE_BUCKET) {
    throw new Error("Private document storage isn't configured (SUPABASE_S3_PRIVATE_BUCKET is unset).")
  }
  const command = new GetObjectCommand({ Bucket: PRIVATE_BUCKET, Key: key })
  return getSignedUrl(s3, command, { expiresIn: 600 })
}

export async function deletePrivateDocument(key: string): Promise<void> {
  if (!PRIVATE_BUCKET) return
  try {
    await s3.send(new DeleteObjectCommand({ Bucket: PRIVATE_BUCKET, Key: key }))
  } catch {
    // Object may already be missing — not fatal
  }
}
