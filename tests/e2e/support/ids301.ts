import { writeFileSync } from "fs"
import { prisma } from "@/lib/db/prisma"
// #301: one existing record per Admin detail/edit page, written to the file named by IDS_FILE (read-only).
async function main() {
  const [spot, dining, stay, activity, route, guide, app] = await Promise.all([
    prisma.touristSpot.findFirst({ select: { id: true } }),
    prisma.diningEstablishment.findFirst({ select: { id: true } }),
    prisma.accommodation.findFirst({ select: { id: true } }),
    prisma.activityOffering.findFirst({ select: { id: true } }).catch(() => null),
    prisma.transportRoute.findFirst({ select: { id: true } }),
    prisma.spotTravelGuide.findFirst({ select: { id: true } }),
    prisma.establishmentApplication.findFirst({ select: { id: true } }),
  ])
  writeFileSync(process.env.IDS_FILE!, JSON.stringify({ spot: spot?.id, dining: dining?.id, stay: stay?.id, activity: activity?.id, route: route?.id, guide: guide?.id, app: app?.id }))
  console.log("ids written")
  process.exit(0)
}
main()
