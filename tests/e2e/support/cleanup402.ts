import { prisma } from "@/lib/db/prisma"
// Removes only the #402 and #403 e2e entries (added inactive, so never offered to the public)
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  const where = { OR: [{ name: { endsWith: "(E2E 402)" } }, { name: { endsWith: "(E2E 403)" } }] }
  const r = await Promise.all([prisma.category.deleteMany({ where }), prisma.amenity.deleteMany({ where }), prisma.diningTag.deleteMany({ where })])
  console.log("cleaned", r.map((x) => x.count).join("/"))
}
main().finally(() => prisma.$disconnect())
