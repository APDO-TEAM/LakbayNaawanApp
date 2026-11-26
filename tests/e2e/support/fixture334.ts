import { prisma } from "@/lib/db/prisma"
import { readFileSync, writeFileSync, existsSync, unlinkSync } from "fs"
// #334: the e2e edits two demo Travel Guides from the Admin Portal (Kanapulan Falls gets an extra
// instruction; Joehanz Swimming Pool is deactivated). "create" backs both guides up; running without
// it puts them back exactly as they were.
const SLUGS = ["kanapulan-falls", "joehanz-swimming-pool"]
const FILE = ".fixture334-backup.json"
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  if (process.argv[2] === "create") {
    if (existsSync(FILE)) throw new Error(`${FILE} exists: restore first`)
    const guides = await prisma.spotTravelGuide.findMany({
      where: { spot: { slug: { in: SLUGS } } },
      select: { id: true, isActive: true, estimatedTravelTime: true, steps: { select: { order: true, transportType: true, instruction: true, boardingLocation: true, dropOffLocation: true, fareRouteId: true, fare: true } } },
    })
    if (guides.length !== SLUGS.length) throw new Error("demo travel guides missing")
    writeFileSync(FILE, JSON.stringify(guides), { mode: 0o600 })
    console.log(JSON.stringify(Object.fromEntries(await Promise.all(guides.map(async (g) => [(await prisma.spotTravelGuide.findUnique({ where: { id: g.id }, select: { spot: { select: { slug: true } } } }))!.spot.slug, g.id])))))
    return
  }
  if (!existsSync(FILE)) return console.log("nothing to restore")
  const guides = JSON.parse(readFileSync(FILE, "utf8")) as { id: string; isActive: boolean; estimatedTravelTime: string | null; steps: Record<string, unknown>[] }[]
  for (const g of guides) {
    await prisma.$transaction([
      prisma.spotTravelGuideStep.deleteMany({ where: { guideId: g.id } }),
      prisma.spotTravelGuide.update({ where: { id: g.id }, data: { isActive: g.isActive, estimatedTravelTime: g.estimatedTravelTime } }),
      prisma.spotTravelGuideStep.createMany({ data: g.steps.map((s) => ({ ...s, guideId: g.id })) as never }),
    ])
  }
  unlinkSync(FILE)
  console.log("restored")
}
main().finally(() => prisma.$disconnect())
