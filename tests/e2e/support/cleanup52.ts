import { prisma } from "@/lib/db/prisma"
import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3"
const NAME = "E2E Notify Inn (delete me)"
async function main() {
  const apps = await prisma.establishmentApplication.findMany({ where: { name: NAME } })
  const s3 = new S3Client({ endpoint: process.env.SUPABASE_S3_ENDPOINT!, region: process.env.SUPABASE_S3_REGION!, credentials: { accessKeyId: process.env.SUPABASE_S3_ACCESS_KEY_ID!, secretAccessKey: process.env.SUPABASE_S3_SECRET_ACCESS_KEY! }, forcePathStyle: true })
  const pub = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${process.env.SUPABASE_S3_BUCKET}/`
  for (const a of apps) {
    for (const u of a.photoUrls) if (u.startsWith(pub)) await s3.send(new DeleteObjectCommand({ Bucket: process.env.SUPABASE_S3_BUCKET!, Key: u.slice(pub.length) }))
    await s3.send(new DeleteObjectCommand({ Bucket: process.env.SUPABASE_S3_PRIVATE_BUCKET!, Key: a.businessPermitKey }))
    await prisma.notification.deleteMany({ where: { link: `/admin/applications/${a.id}` } })
  }
  await prisma.establishmentApplication.deleteMany({ where: { name: NAME } })
  console.log("cleaned", apps.length); process.exit(0)
}
main()
