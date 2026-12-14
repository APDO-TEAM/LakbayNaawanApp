import { prisma } from "@/lib/db/prisma"
// #313: a throwaway application on the DEMO database whose photos (a sample spot's existing images) are
// previewed in Admin with the system's carousel viewer. Prints its id; running without "create" removes it.
const EMAIL = "e2e.313.viewer@example.com"
async function main() {
  if (!process.env.DATABASE_URL?.includes("egnqrzzktcngwmxskngx")) throw new Error("demo database only")
  await prisma.establishmentApplication.deleteMany({ where: { applicantEmail: EMAIL } })
  if (process.argv[2] !== "create") return console.log("cleaned")
  const imgs = await prisma.touristSpotImage.findMany({ where: { spot: { slug: "redgs-green-village-camping-site-wellness-hub" } }, select: { url: true }, orderBy: { order: "asc" }, take: 4 })
  const a = await prisma.establishmentApplication.create({
    data: {
      establishmentType: "DESTINATION", name: "E2E 313 Photo Viewer Spot", description: "A throwaway application for the #313 e2e test.",
      address: "Poblacion, Naawan, Misamis Oriental", applicantName: "E2E 313", applicantEmail: EMAIL, businessPermitKey: "e2e/313-permit.pdf",
      photoUrls: imgs.map((i) => i.url), status: "UNDER_REVIEW",
    },
  })
  console.log(a.id)
}
main().finally(() => prisma.$disconnect())
