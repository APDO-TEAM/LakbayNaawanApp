import { prisma } from "@/lib/db/prisma"
// #165: Naawan Tourism Feedback sent by the e2e tests, and its admin notifications.
async function main() {
  const tf = await prisma.tourismFeedback.findMany({ where: { message: { contains: "(E2E delete me)" } }, select: { id: true } })
  await prisma.notification.deleteMany({ where: { link: { in: tf.map((t) => `/admin/tourism-feedback?highlight=${t.id}#tf-${t.id}`) } } })
  const r = await prisma.tourismFeedback.deleteMany({ where: { id: { in: tf.map((t) => t.id) } } })
  console.log(`cleaned ${r.count} tourism feedback`)
  process.exit(0)
}
main()
