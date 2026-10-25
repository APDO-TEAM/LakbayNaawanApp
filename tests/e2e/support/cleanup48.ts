import { prisma } from "@/lib/db/prisma"
import { S3Client, DeleteObjectCommand } from "@aws-sdk/client-s3"
async function main() {
  const accs = await prisma.accommodation.findMany({ where: { name: "E2E Add Accommodation (delete me)" }, include: { images: true } })
  const s3 = new S3Client({ endpoint: process.env.SUPABASE_S3_ENDPOINT!, region: process.env.SUPABASE_S3_REGION!, credentials: { accessKeyId: process.env.SUPABASE_S3_ACCESS_KEY_ID!, secretAccessKey: process.env.SUPABASE_S3_SECRET_ACCESS_KEY! }, forcePathStyle: true })
  const pub = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${process.env.SUPABASE_S3_BUCKET}/`
  let files = 0
  for (const a of accs) {
    for (const u of [...a.images.map((i) => i.url), a.coverImage ?? ""]) if (u.startsWith(pub)) { await s3.send(new DeleteObjectCommand({ Bucket: process.env.SUPABASE_S3_BUCKET!, Key: u.slice(pub.length) })); files++ }
    await prisma.accommodation.delete({ where: { id: a.id } })
  }
  console.log("cleaned", accs.length, "accommodations,", files, "file deletes")
  process.exit(0)
}
main()
