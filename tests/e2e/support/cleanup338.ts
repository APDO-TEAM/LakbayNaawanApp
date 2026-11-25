import { prisma } from "@/lib/db/prisma"
// Removes the e2e test entries for #336–#338 from the DEMO database.
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  const where = { OR: [{ name: { contains: "(E2E 338)" } }, { name: { startsWith: "Probe ", endsWith: " 338" } }] }
  const r = await Promise.all([prisma.category.deleteMany({ where }), prisma.amenity.deleteMany({ where }), prisma.diningTag.deleteMany({ where })])
  console.log("cleaned", r.map((x) => x.count).join("/"))
  process.exit(0)
}
main()
