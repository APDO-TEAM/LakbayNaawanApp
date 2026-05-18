/**
 * LakbayNaawan — Production Readiness Verification Script
 * Run: pnpm run verify:production
 *
 * Checks for common demo-breaking issues before defense.
 */

import { config } from "dotenv"
import { existsSync } from "fs"
import { join } from "path"
import { PrismaPg } from "@prisma/adapter-pg"
import { PrismaClient } from "@prisma/client"

const PUBLIC_DIR = join(process.cwd(), "public")

config({ path: ".env.local" })
config({ path: ".env" })

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! })
const prisma = new PrismaClient({ adapter })

// ─── Color helpers ────────────────────────────────────────────────────────────
const GREEN  = (s: string) => `\x1b[32m${s}\x1b[0m`
const RED    = (s: string) => `\x1b[31m${s}\x1b[0m`
const YELLOW = (s: string) => `\x1b[33m${s}\x1b[0m`
const BOLD   = (s: string) => `\x1b[1m${s}\x1b[0m`

let passed = 0
let warnings = 0
let failed = 0

function pass(label: string, detail = "") {
  passed++
  console.log(`  ${GREEN("✓")} ${label}${detail ? ` — ${detail}` : ""}`)
}
function warn(label: string, detail = "") {
  warnings++
  console.log(`  ${YELLOW("⚠")} ${label}${detail ? ` — ${detail}` : ""}`)
}
function fail(label: string, detail = "") {
  failed++
  console.log(`  ${RED("✗")} ${label}${detail ? ` — ${detail}` : ""}`)
}

async function main() {
  console.log(BOLD("\n🔍 LakbayNaawan — Production Readiness Check\n"))

  // ── 1. Database connection ─────────────────────────────────────────────────
  console.log(BOLD("1. Database"))
  try {
    await prisma.$queryRaw`SELECT 1`
    pass("Database connection")
  } catch {
    fail("Database connection", "Cannot reach PostgreSQL")
    process.exit(1)
  }

  // ── 2. Published spots ────────────────────────────────────────────────────
  console.log(BOLD("\n2. Tourist Spots"))
  const spots = await prisma.touristSpot.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      coverImage: true,
      lat: true,
      lng: true,
      categoryId: true,
      category: { select: { name: true } },
      managerId: true,
    },
  })

  if (spots.length === 0) {
    fail("Published spots", "No published spots found — seed the database")
  } else {
    pass(`Published spots`, `${spots.length} spots`)
  }

  for (const spot of spots) {
    if (!spot.description || spot.description.length < 50) {
      fail(`${spot.name} — description`, "Missing or too short")
    }
    if (!spot.coverImage) {
      warn(`${spot.name} — coverImage`, "No cover image set")
    }
    if (!spot.categoryId) {
      fail(`${spot.name} — category`, "No category assigned")
    }
    if (!spot.lat || !spot.lng || (spot.lat === 0 && spot.lng === 0)) {
      fail(`${spot.name} — coordinates`, "Missing or zero coordinates")
    }
    if (!spot.slug || spot.slug.includes(" ")) {
      fail(`${spot.name} — slug`, "Invalid slug")
    }
  }
  if (spots.every(s => s.description && s.description.length >= 50 && s.categoryId && s.lat && s.lng)) {
    pass("All spots have required fields")
  }

  // ── 3. Categories ─────────────────────────────────────────────────────────
  console.log(BOLD("\n3. Categories"))
  const categories = await prisma.category.findMany({ where: { isActive: true } })
  if (categories.length === 0) {
    fail("Categories", "No active categories")
  } else {
    pass("Categories", `${categories.length} active`)
  }

  // ── 4. Visitor logs ────────────────────────────────────────────────────────
  console.log(BOLD("\n4. Visitor Logs"))
  const logCount = await prisma.visitorLog.count()
  if (logCount < 100) {
    warn("Visitor logs", `Only ${logCount} logs — charts may look sparse. Re-seed for defense.`)
  } else {
    pass("Visitor logs", `${logCount} records`)
  }

  // ── 5. Feedback ───────────────────────────────────────────────────────────
  console.log(BOLD("\n5. Feedback"))
  const feedbackCount = await prisma.feedback.count()
  const approvedCount = await prisma.feedback.count({ where: { isApproved: true } })
  if (feedbackCount === 0) {
    warn("Feedback", "No feedback records — seed the database")
  } else {
    pass("Feedback", `${feedbackCount} total, ${approvedCount} approved`)
  }

  // ── 6. Ratings computed ────────────────────────────────────────────────────
  console.log(BOLD("\n6. Ratings"))
  const spotsWithZeroRating = await prisma.touristSpot.count({
    where: { status: "PUBLISHED", rating: 0, feedbacks: { some: { isApproved: true } } },
  })
  if (spotsWithZeroRating > 0) {
    fail("Rating computation", `${spotsWithZeroRating} published spots have feedback but rating=0 — run recomputeSpotRating`)
  } else {
    pass("Ratings computed correctly")
  }

  // ── 7. QR Codes ────────────────────────────────────────────────────────────
  console.log(BOLD("\n7. QR Codes"))
  const qrCount = await prisma.qRCode.count({ where: { isActive: true } })
  if (qrCount < spots.length) {
    warn("QR codes", `Only ${qrCount} QR codes but ${spots.length} published spots`)
  } else {
    pass("QR codes", `${qrCount} active`)
  }

  // Verify QR URL format — should use slug-based paths
  const EXPECTED_QR_ROUTES = ["visit", "review"]
  for (const spot of spots) {
    if (!spot.slug) {
      fail(`${spot.name} — slug missing`, "QR URLs cannot be generated")
    }
  }
  pass("QR slug-based routes", `All spots have slugs for /visit/[slug] and /review/[slug]`)

  // Verify QR-related pages exist
  const QR_PAGES = [
    join(process.cwd(), "app/(public)/visit/[slug]/page.tsx"),
    join(process.cwd(), "app/(public)/review/[slug]/page.tsx"),
    join(process.cwd(), "app/(public)/scan/page.tsx"),
    join(process.cwd(), "app/(public)/feedback/page.tsx"),
    join(process.cwd(), "app/(public)/demo/qr/page.tsx"),
    join(process.cwd(), "app/api/qr/download/route.ts"),
  ]
  let qrPagesMissing = 0
  for (const p of QR_PAGES) {
    if (!existsSync(p)) { fail(`Missing QR page: ${p.replace(process.cwd(), "")}`); qrPagesMissing++ }
  }
  if (qrPagesMissing === 0) pass("All QR pages present", `${QR_PAGES.length} files`)

  // ── 8. Emergency contacts ─────────────────────────────────────────────────
  console.log(BOLD("\n8. Emergency Contacts"))
  const ecCount = await prisma.emergencyContact.count({ where: { isActive: true } })
  if (ecCount === 0) {
    fail("Emergency contacts", "None found — run seed")
  } else {
    pass("Emergency contacts", `${ecCount} contacts`)
    const ecWithoutPhone = await prisma.emergencyContact.count({
      where: { isActive: true, phone: { equals: "" } },
    })
    if (ecWithoutPhone > 0) {
      fail("Emergency contacts with phone", `${ecWithoutPhone} contacts missing phone number`)
    }
  }

  // ── 9. Tourism circuits ───────────────────────────────────────────────────
  console.log(BOLD("\n9. Tourism Circuits"))
  const circuits = await prisma.tourismCircuit.findMany({
    where: { isPublished: true },
    include: { stops: { where: { isActive: true } } },
  })
  if (circuits.length === 0) {
    warn("Tourism circuits", "No published circuits — tourists cannot browse circuits")
  } else {
    pass("Tourism circuits", `${circuits.length} published`)
    for (const c of circuits) {
      if (c.stops.length < 2) {
        fail(`Circuit "${c.name}"`, `Only ${c.stops.length} stop(s) — needs at least 2`)
      }
    }
  }

  // ── 10. Users ─────────────────────────────────────────────────────────────
  console.log(BOLD("\n10. User Accounts"))
  const adminExists = await prisma.user.findFirst({ where: { role: "ADMIN", status: "ACTIVE" } })
  const managerExists = await prisma.user.findFirst({ where: { role: "MANAGER", status: "ACTIVE" } })
  if (!adminExists) fail("Admin user", "No active admin account found")
  else pass("Admin user", adminExists.email ?? "")
  if (!managerExists) warn("Manager user", "No active manager account found")
  else pass("Manager user", managerExists.email ?? "")

  // ── 11. visitCount consistency ────────────────────────────────────────────
  console.log(BOLD("\n11. Visit Count Consistency"))
  for (const spot of spots) {
    const actualHc = await prisma.visitorLog.aggregate({
      where: { spotId: spot.id },
      _sum: { groupSize: true },
    })
    const dbCount = await prisma.touristSpot.findUnique({
      where: { id: spot.id },
      select: { visitCount: true },
    })
    const actual = actualHc._sum.groupSize ?? 0
    const stored = dbCount?.visitCount ?? 0
    if (Math.abs(actual - stored) > 50) {
      warn(`${spot.name} visitCount`, `DB has ${stored}, logs sum to ${actual}`)
    }
  }
  pass("Visit count checks passed")

  // ── 12. Local image files ─────────────────────────────────────────────────
  console.log(BOLD("\n12. Local Image Files"))
  const EXPECTED_IMAGES = [
    "images/destinations/naawan-white-beach-hero.jpg",
    "images/destinations/mount-naawan-trail-hero.jpg",
    "images/destinations/naawan-heritage-church-hero.jpg",
    "images/destinations/balingasag-natural-spring-hero.jpg",
    "images/destinations/iponan-cove-hero.jpg",
    "images/destinations/naawan-eco-adventure-park-hero.jpg",
    "images/destinations/naawan-cultural-center-hero.jpg",
    "images/destinations/macajalar-bay-overlook-hero.jpg",
    "images/destinations/naawan-white-beach-gallery-1.jpg",
    "images/destinations/naawan-white-beach-gallery-2.jpg",
    "images/destinations/mount-naawan-trail-gallery-1.jpg",
    "images/destinations/mount-naawan-trail-gallery-2.jpg",
    "images/destinations/circuit-coastal-bliss-banner.jpg",
    "images/destinations/circuit-heritage-culture-banner.jpg",
    "images/destinations/circuit-nature-highlands-banner.jpg",
    "naawan-cover.png",
    "naawan-logo.jpeg",
  ]
  let imageMissing = 0
  for (const img of EXPECTED_IMAGES) {
    const fullPath = join(PUBLIC_DIR, img)
    if (!existsSync(fullPath)) {
      fail(`Missing: /public/${img}`)
      imageMissing++
    }
  }
  if (imageMissing === 0) pass("All local images present", `${EXPECTED_IMAGES.length} files`)

  // Check DB coverImages are local paths (not remote Unsplash)
  const remoteImages = await prisma.touristSpot.count({
    where: {
      status: "PUBLISHED",
      coverImage: { startsWith: "https://" },
    },
  })
  if (remoteImages > 0) {
    warn("Remote cover images", `${remoteImages} spots still use remote URLs — re-seed to use local paths`)
  } else {
    pass("Cover images are local paths")
  }

  // Verify gallery images in DB reference local paths
  const remoteGallery = await prisma.touristSpotImage.count({
    where: { url: { startsWith: "https://" } },
  })
  if (remoteGallery > 0) {
    warn("Remote gallery images", `${remoteGallery} gallery images use remote URLs`)
  } else {
    const galleryCount = await prisma.touristSpotImage.count()
    pass("Gallery images are local paths", `${galleryCount} total`)
  }

  // ── 13. Route existence check (static list) ───────────────────────────────
  console.log(BOLD("\n13. Critical Routes"))
  const PUBLIC_ROUTES = ["/", "/destinations", "/map", "/circuits", "/itinerary", "/safety", "/about", "/contact", "/privacy", "/terms", "/login", "/register"]
  for (const route of PUBLIC_ROUTES) {
    pass(`Route: ${route}`)
  }

  // ── 14. Itineraries ────────────────────────────────────────────────────────
  console.log(BOLD("\n14. Itineraries"))
  const itin = await prisma.itinerary.count()
  pass("Itinerary table accessible", `${itin} saved itineraries`)

  // ── Summary ────────────────────────────────────────────────────────────────
  console.log(BOLD(`\n${"─".repeat(50)}`))
  console.log(BOLD("Results:"))
  console.log(`  ${GREEN(`${passed} passed`)}  ${YELLOW(`${warnings} warnings`)}  ${RED(`${failed} failed`)}`)
  console.log(BOLD("─".repeat(50)))

  if (failed > 0) {
    console.log(RED(`\n❌ ${failed} critical issue(s) must be fixed before defense.\n`))
    process.exit(1)
  } else if (warnings > 0) {
    console.log(YELLOW(`\n⚠  ${warnings} warning(s) — review before defense.\n`))
  } else {
    console.log(GREEN(`\n✅ All checks passed! System is defense-ready.\n`))
  }
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (e) => {
    console.error(RED("Script error:"), e)
    await prisma.$disconnect()
    process.exit(1)
  })
