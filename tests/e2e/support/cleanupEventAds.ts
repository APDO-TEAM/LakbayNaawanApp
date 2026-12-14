import { prisma } from "@/lib/db/prisma"
import { deleteImage } from "@/lib/services/storage.service"
// #102 creates "E2E Fiesta (delete me)" ads; remove them and their uploaded posters.
async function main() {
  const ads = await prisma.activityAdvertisement.findMany({ where: { title: { endsWith: "(delete me)" } } })
  for (const a of ads) await deleteImage(a.imageUrl).catch(() => {})
  await prisma.activityAdvertisement.deleteMany({ where: { id: { in: ads.map((a) => a.id) } } })
  console.log("removed", ads.length, "e2e event ads")
  process.exit(0)
}
main()
