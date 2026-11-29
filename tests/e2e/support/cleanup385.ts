import { prisma } from "@/lib/db/prisma"
// Removes the #385 e2e amenity
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  const r = await prisma.amenity.deleteMany({ where: { name: { contains: "(E2E 385)" } } })
  console.log(`cleaned ${r.count}`)
}
main().finally(() => prisma.$disconnect())
