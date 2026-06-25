import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3"
import { validateUploadedImage, generateSafeFilename } from "@/lib/security/sanitize"

const BUCKET = process.env.SUPABASE_S3_BUCKET!
const PUBLIC_URL_BASE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}`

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
