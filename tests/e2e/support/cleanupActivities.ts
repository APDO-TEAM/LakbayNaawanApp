import { prisma } from "@/lib/db/prisma"
// #19 creates "E2E Kayaking <timestamp> (delete me)" official activities; remove them.
async function main() {
  const where = { name: { startsWith: "E2E Kayaking", endsWith: "(delete me)" } }
  const acts = await prisma.activity.findMany({ where, select: { id: true } })
  await prisma.activityOffering.deleteMany({ where: { activityId: { in: acts.map((a) => a.id) } } })
  const { count } = await prisma.activity.deleteMany({ where })
  console.log("removed", count, "e2e activities")
  process.exit(0)
}
main()
