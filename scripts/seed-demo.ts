/**
 * Demo / testing database seeding (#168). Developer-run:
 *
 *   npx tsx scripts/seed-demo.ts
 *
 * Target: DEMO_DIRECT_URL from .env.staging — refuses anything but the demo Supabase project.
 * Source: the real establishments, read (only) from DATABASE_URL in .env.local.
 *
 * 1. Wipes the demo database (demo only) and copies the real tourist spots, dining, accommodations,
 *    rooms, fees, Things to Do, events and fare routes. Real people are not copied: managers become
 *    demo accounts, and real check-ins, reviews, notifications and audit logs stay in production.
 * 2. Fills gaps with realistic sample values and generates a year of visitor activity, reviews,
 *    tourism feedback, fare routes, Travel Guides and saved itineraries (scripts/seed-demo-itineraries.ts). Every synthetic value is demo data — the demo
 *    site shows a "Demo data" banner (NEXT_PUBLIC_DEMO_MODE=1).
 *
 * Re-running rebuilds the demo data from scratch (same mix and patterns; dates follow today).
 */
import { readFileSync } from "node:fs"
import { execFileSync } from "node:child_process"
import { randomUUID } from "node:crypto"
import { Client } from "pg"
import { hash } from "bcryptjs"

const DEMO_REF = "egnqrzzktcngwmxskngx"
const PROD_REF = "kwevwqvplcppriesgajo"

function envFile(path: string): Record<string, string> {
  const out: Record<string, string> = {}
  try {
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/)
      if (m) out[m[1]] = m[2].replace(/^"(.*)"$/, "$1")
    }
  } catch { /* missing file */ }
  return out
}

const staging = envFile(".env.staging")
const local = envFile(".env.local")
const TARGET = process.env.DEMO_DIRECT_URL ?? staging.DEMO_DIRECT_URL
const SOURCE = process.env.SOURCE_DATABASE_URL ?? local.DATABASE_URL
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? staging.DEMO_PASSWORD

if (!TARGET || !TARGET.includes(DEMO_REF) || TARGET.includes(PROD_REF)) {
  console.error("Refusing: DEMO_DIRECT_URL must point at the demo Supabase project only.")
  process.exit(1)
}
if (!SOURCE) { console.error("No source DATABASE_URL (.env.local)."); process.exit(1) }
if (!DEMO_PASSWORD || DEMO_PASSWORD.length < 10) { console.error("Set DEMO_PASSWORD (10+ characters) in .env.staging for the demo accounts."); process.exit(1) }

// ─── Deterministic randomness ────────────────────────────────────────────────
let seed = 168
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1))
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)]
const weighted = <T,>(xs: readonly { v: T; w: number }[]) => {
  let r = rand() * xs.reduce((s, x) => s + x.w, 0)
  for (const x of xs) { if ((r -= x.w) <= 0) return x.v }
  return xs[xs.length - 1].v
}
const cuid = () => "demo" + randomUUID().replace(/-/g, "").slice(0, 21)
const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5)

const TERMINAL = { lat: 8.4335, lng: 124.2925 }
function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371, rad = (d: number) => (d * Math.PI) / 180
  const x = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x))
}

// Real content that is copied, parents before children (FK order is also checked below)
const COPY = [
  "Category", "Amenity", "Activity", "DiningTag",
  "TouristSpot", "TouristSpotImage", "FareRate", "EntranceFeeSchedule", "TransportRoute",
  "TourismCircuit", "TourismCircuitStop", "QRCode", "EmergencyContact",
  "ActivityOffering", "ActivityImage", "ActivityAdvertisement",
  "DiningEstablishment", "DiningImage",
  "Accommodation", "AccommodationImage", "RoomType",
  "SpotTravelGuide", "SpotTravelGuideStep",
  "_ActivityToTouristSpot", "_AmenityToTouristSpot", "_AccommodationToAmenity",
  "_DiningEstablishmentToDiningTag", "_DiningEstablishmentToTouristSpot",
]

async function main() {
  const src = new Client({ connectionString: SOURCE })
  const dst = new Client({ connectionString: TARGET })
  await src.connect()
  await dst.connect()
  // Production is only ever read
  await src.query("SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY")
  const ref = (await dst.query("select current_database() as db")).rows[0]
  console.log(`Demo database (${DEMO_REF}) ← real establishments (read-only). DB: ${ref.db}`)

  // Column types (json columns are sent as text) and user references, from the demo schema
  const cols = new Map<string, { name: string; type: string }[]>()
  for (const r of (await dst.query(`select table_name, column_name, data_type from information_schema.columns where table_schema='public' order by ordinal_position`)).rows) {
    if (!cols.has(r.table_name)) cols.set(r.table_name, [])
    cols.get(r.table_name)!.push({ name: r.column_name, type: r.data_type })
  }
  const userFks = (await dst.query(`
    select tc.table_name, kcu.column_name from information_schema.table_constraints tc
    join information_schema.key_column_usage kcu on tc.constraint_name = kcu.constraint_name
    join information_schema.constraint_column_usage ccu on tc.constraint_name = ccu.constraint_name
    where tc.constraint_type='FOREIGN KEY' and ccu.table_name='User' and tc.table_schema='public'`)).rows as { table_name: string; column_name: string }[]

  // ─── 1. Wipe the demo database ────────────────────────────────────────────
  const tables = [...cols.keys()].filter((t) => t !== "_prisma_migrations")
  await dst.query(`TRUNCATE ${tables.map((t) => `"${t}"`).join(", ")} RESTART IDENTITY CASCADE`)
  console.log(`Cleared ${tables.length} demo tables`)

  // ─── 2. Copy the real establishments ──────────────────────────────────────
  const copied: Record<string, Record<string, unknown>[]> = {}
  const isTest = (row: Record<string, unknown>) => Object.values(row).some((v) => typeof v === "string" && /\(E2E delete me\)|\(e2e \d+\)/i.test(v))
  // Tables production doesn't have yet (a migration not applied there) are skipped
  const srcTables = new Set((await src.query(`select table_name from information_schema.tables where table_schema='public'`)).rows.map((r) => r.table_name as string))
  for (const t of COPY) {
    if (!cols.has(t) || !srcTables.has(t)) continue
    const rows = (await src.query(`select * from "${t}"`)).rows.filter((r) => !isTest(r))
    copied[t] = rows
  }
  // Join rows pointing at skipped test records are dropped with them
  const ids = (t: string) => new Set((copied[t] ?? []).map((r) => r.id as string))
  const joinParent: Record<string, [string, string]> = {
    _ActivityToTouristSpot: ["Activity", "TouristSpot"], _AmenityToTouristSpot: ["Amenity", "TouristSpot"],
    _AccommodationToAmenity: ["Accommodation", "Amenity"], _DiningEstablishmentToDiningTag: ["DiningEstablishment", "DiningTag"],
    _DiningEstablishmentToTouristSpot: ["DiningEstablishment", "TouristSpot"],
  }
  for (const [j, [a, b]] of Object.entries(joinParent)) {
    if (copied[j]) { const A = ids(a), B = ids(b); copied[j] = copied[j].filter((r) => A.has(r.A as string) && B.has(r.B as string)) }
  }

  // Managers and other people become demo accounts with the same id (relationships stay intact)
  const userIds = new Set<string>()
  for (const { table_name, column_name } of userFks) for (const r of copied[table_name] ?? []) if (r[column_name]) userIds.add(r[column_name] as string)
  const roles = new Map<string, string>(
    userIds.size ? (await src.query(`select id, role from "User" where id = any($1)`, [[...userIds]])).rows.map((r) => [r.id, r.role]) : []
  )
  const passwordHash = await hash(DEMO_PASSWORD, 12)
  const placeOf = (uid: string) =>
    (copied.TouristSpot ?? []).find((s) => s.managerId === uid)?.name ??
    (copied.DiningEstablishment ?? []).find((s) => s.managerId === uid)?.name ??
    (copied.Accommodation ?? []).find((s) => s.managerId === uid)?.name
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40)
  const users: { id: string; email: string; name: string; role: string }[] = [
    { id: cuid(), email: "admin@demo.lakbaynaawan.ph", name: "Demo Tourism Officer", role: "ADMIN" },
  ]
  let n = 0
  for (const uid of userIds) {
    const role = roles.get(uid) ?? "MANAGER"
    const place = placeOf(uid) as string | undefined
    if (role === "ADMIN") { users.push({ id: uid, email: `admin${++n}@demo.lakbaynaawan.ph`, name: "Demo Admin", role }); continue }
    users.push({ id: uid, email: `manager.${slug(place ?? `account-${++n}`)}@demo.lakbaynaawan.ph`, name: `Demo Manager — ${place ?? "Establishment"}`, role })
  }
  const seenEmail = new Set<string>()
  for (const u of users) {
    let email = u.email, i = 2
    while (seenEmail.has(email)) email = u.email.replace("@", `-${i++}@`)
    seenEmail.add(email)
    await dst.query(`insert into "User"(id, email, name, role, status, password, "updatedAt") values ($1,$2,$3,$4,'ACTIVE',$5, now())`, [u.id, email, u.name, u.role, passwordHash])
    u.email = email
  }

  const insert = async (t: string, rows: Record<string, unknown>[]) => {
    const tc = cols.get(t)!
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200)
      const names = tc.map((c) => c.name).filter((c) => chunk.some((r) => c in r))
      const params: unknown[] = []
      const values = chunk.map((r) => `(${names.map((c) => {
        const type = tc.find((x) => x.name === c)!.type
        const v = r[c]
        params.push(v != null && (type === "json" || type === "jsonb") ? JSON.stringify(v) : v ?? null)
        return `$${params.length}`
      }).join(",")})`)
      await dst.query(`insert into "${t}"(${names.map((c) => `"${c}"`).join(",")}) values ${values.join(",")}`, params)
    }
  }
  for (const t of COPY) if (copied[t]?.length) { await insert(t, copied[t]); console.log(`  ${t}: ${copied[t].length}`) }

  // ─── 3. Fill gaps with sample values (demo only) ──────────────────────────
  const spots = (await dst.query(`select s.id, s.name, s.slug, s.lat, s.lng, s.barangay, s.status, s."adultFee", s."openingTime", c.slug as category
    from "TouristSpot" s left join "Category" c on c.id = s."categoryId"`)).rows as { id: string; name: string; slug: string; lat: number; lng: number; barangay: string | null; status: string; adultFee: number | null; openingTime: string | null; category: string | null }[]
  const published = spots.filter((s) => s.status === "PUBLISHED")
  const terminal = spots.find((s) => s.slug === "naawan-bus-terminal")
  const upland = (s: { category: string | null; name: string }) => /mountain|waterfall|falls|spring|nature|camp/i.test(`${s.category} ${s.name}`)

  let filled = 0
  for (const s of published) {
    const hasSchedule = (await dst.query(`select 1 from "EntranceFeeSchedule" where "spotId"=$1 limit 1`, [s.id])).rowCount
    if (s.adultFee == null && !hasSchedule) {
      const adult = upland(s) ? pick([20, 30, 50]) : pick([50, 80, 100])
      await dst.query(`update "TouristSpot" set "adultFee"=$2, "childFee"=$3, "seniorFee"=$4, "entryFee"=$2 where id=$1`, [s.id, adult, round5(adult * 0.5), round5(adult * 0.8)])
      filled++
    }
    if (!s.openingTime) {
      await dst.query(`update "TouristSpot" set "openingTime"=$2, "closingTime"=$3 where id=$1`, [s.id, upland(s) ? "07:00" : "08:00", upland(s) ? "17:00" : "18:00"])
      filled++
    }
  }
  const rooms = await dst.query(`update "RoomType" set "pricePerNight" = 1500 where "pricePerNight" is null or "pricePerNight" = 0 returning id`).catch(() => ({ rowCount: 0 }))
  console.log(`Filled ${filled} missing spot fees/hours, ${rooms.rowCount ?? 0} room prices (sample values)`)

  // Fare routes: from Naawan Bus Terminal to every spot, and between nearby spots (itinerary costs)
  const routeKey = new Set((await dst.query(`select "fromSpotId", "toSpotId", "transportType" from "TransportRoute"`)).rows.map((r) => `${r.fromSpotId}>${r.toSpotId}`))
  const hasRoute = (a: string, b: string) => routeKey.has(`${a}>${b}`) || routeKey.has(`${b}>${a}`)
  const addRoute = async (from: string, to: string, type: string, fare: number) => {
    await dst.query(`insert into "TransportRoute"(id, "fromSpotId", "toSpotId", "transportType", fare, "isBidirectional", "isActive", "updatedAt") values ($1,$2,$3,$4,$5,true,true,now())`, [cuid(), from, to, type, fare])
    routeKey.add(`${from}>${to}`)
  }
  let routes = 0
  const guidePlans = new Map<string, { steps: { type: string; instruction: string; board: string; drop: string; fare: number }[]; minutes: number }>()
  if (terminal) {
    for (const s of published) {
      const d = km(TERMINAL, s)
      const transfer = s.barangay ? `Brgy. ${s.barangay} junction` : "the highway junction"
      const steps = d < 3 || !upland(s)
        ? [{ type: "BAJAJ", instruction: "Ride a Bajaj", board: "Naawan Bus Terminal", drop: s.name, fare: round5(15 + d * 6) }]
        : [
            { type: "BAJAJ", instruction: "Ride a Bajaj", board: "Naawan Bus Terminal", drop: transfer, fare: 20 },
            { type: "HABAL_HABAL", instruction: "Ride a Habal-habal", board: transfer, drop: `${s.name} entrance`, fare: round5(20 + d * 8) },
          ]
      const total = steps.reduce((a, b) => a + b.fare, 0)
      if (!hasRoute(terminal.id, s.id)) { await addRoute(terminal.id, s.id, steps.length > 1 ? "HABAL_HABAL" : "BAJAJ", total); routes++ }
      guidePlans.set(s.id, { steps, minutes: Math.round((d / 22) * 60) + 5 * steps.length })
    }
  }
  // Every pair of destinations, so generated itineraries price each ride (tricycle in town,
  // habal-habal for upland spots)
  const dests = published.filter((s) => s.slug !== "naawan-bus-terminal")
  for (const [i, s] of dests.entries()) {
    for (const o of dests.slice(i + 1)) {
      if (hasRoute(s.id, o.id)) continue
      const d = km(s, o)
      await addRoute(s.id, o.id, upland(s) || upland(o) ? "HABAL_HABAL" : "TRICYCLE", round5(15 + d * (upland(s) || upland(o) ? 9 : 7)))
      routes++
    }
  }
  console.log(`Added ${routes} sample fare routes`)

  // Travel Guides for spots without one; a one-ride guide uses the registered route's fare
  let guides = 0
  const existingGuides = new Set((await dst.query(`select "spotId" from "SpotTravelGuide"`)).rows.map((r) => r.spotId))
  for (const s of published) {
    const plan = guidePlans.get(s.id)
    if (!plan || existingGuides.has(s.id)) continue
    const gid = cuid()
    await dst.query(`insert into "SpotTravelGuide"(id, "spotId", "estimatedTravelTime", "isActive", "updatedAt") values ($1,$2,$3,true,now())`, [gid, s.id, `${plan.minutes}–${plan.minutes + 10} minutes`])
    const route = plan.steps.length === 1 && terminal
      ? (await dst.query(`select id from "TransportRoute" where "fromSpotId"=$1 and "toSpotId"=$2 and "isActive" limit 1`, [terminal.id, s.id])).rows[0]?.id ?? null
      : null
    for (const [i, st] of plan.steps.entries()) {
      await dst.query(`insert into "SpotTravelGuideStep"(id, "guideId", "order", "transportType", instruction, "boardingLocation", "dropOffLocation", "fareRouteId", fare) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [cuid(), gid, i + 1, st.type, st.instruction, st.board, st.drop, route, route ? null : st.fare])
    }
    guides++
  }
  console.log(`Added ${guides} Travel Guides`)

  // ─── 4. A year of visitor activity ────────────────────────────────────────
  // Summer (Mar–May), Holy Week and December are busy; weekends busier; popular spots get more
  const MONTH_WEIGHT = [0.8, 0.8, 1.2, 1.6, 1.8, 1.1, 0.8, 0.8, 0.7, 0.8, 0.9, 1.5]
  const DAY_WEIGHT = [1.9, 0.7, 0.6, 0.6, 0.7, 1.0, 2.0] // Sun..Sat
  const popularity = new Map(published.map((s, i) => [s.id, i % 4 === 0 ? 3 : i % 3 === 0 ? 2 : 1]))
  const stays = (await dst.query(`select id, "spotId" from "Accommodation" where status='PUBLISHED'`)).rows as { id: string; spotId: string | null }[]
  const ORIGINS = [
    { residence: "Cagayan de Oro City", province: "Misamis Oriental", w: 30 }, { residence: "Naawan", province: null, w: 12 } /* locals: the reports count a log without a province as Local (#203) */,
    { residence: "Initao", province: "Misamis Oriental", w: 8 }, { residence: "Manticao", province: "Misamis Oriental", w: 6 },
    { residence: "Iligan City", province: "Lanao del Norte", w: 14 }, { residence: "Opol", province: "Misamis Oriental", w: 5 },
    { residence: "Malaybalay City", province: "Bukidnon", w: 5 }, { residence: "Ozamiz City", province: "Misamis Occidental", w: 4 },
    { residence: "Davao City", province: "Davao del Sur", w: 3 }, { residence: "Cebu City", province: "Cebu", w: 3 },
    { residence: "Manila", province: "Metro Manila", w: 2 },
    // A few foreign visitors (#203)
    { residence: "Seoul", province: null, country: "South Korea", w: 1.2 }, { residence: "Los Angeles", province: null, country: "United States", w: 0.8 },
    { residence: "Tokyo", province: null, country: "Japan", w: 0.5 }, { residence: "Sydney", province: null, country: "Australia", w: 0.4 },
  ].map((o) => ({ v: o as { residence: string; province: string | null; country?: string; w: number }, w: o.w }))
  // Visitor names from common Filipino first and last names, so a year of records doesn't repeat a few people (#203)
  const FIRST = ["Maria", "Juan", "Angelica", "Mark", "Kristine", "Rodel", "Jessa Mae", "Ramon", "Grace", "Paolo", "Liezel", "Jun", "Shiela Mae", "Arnel", "Rhea", "Joshua", "Princess", "Kenneth", "Jerome", "Mae Ann", "Christian", "Daisy", "Rey", "Lovely", "Jonathan", "Cherry", "Bryan", "Kimberly", "Ronald", "Hazel", "Vincent", "Joy", "Carlo", "Ana Marie", "Dennis", "April", "Jayson", "Nicole", "Romeo", "Sarah"]
  const LAST = ["Santos", "dela Cruz", "Reyes", "Villanueva", "Bautista", "Gonzales", "Tan", "Abellana", "Lumbre", "Cabahug", "Pabillore", "Ladera", "Ochea", "Dagondon", "Galarrita", "Emata", "Sabio", "Pacana", "Lagura", "Ybañez", "Daba", "Neri", "Acenas", "Roa", "Chaves", "Valmores", "Bacus", "Jamisola", "Labis", "Salvaña"]
  const person = () => `${pick(FIRST)} ${pick(LAST)}`
  const end = new Date(); end.setHours(0, 0, 0, 0)
  const days: { date: Date; w: number }[] = []
  for (let i = 365; i >= 1; i--) {
    const d = new Date(end); d.setDate(d.getDate() - i)
    let w = MONTH_WEIGHT[d.getMonth()] * DAY_WEIGHT[d.getDay()]
    if (d.getMonth() === 11 && d.getDate() >= 24 && d.getDate() <= 31) w *= 1.8 // holidays
    days.push({ date: d, w })
  }
  // About 7 check-ins a day on average over the year, more on weekends, summer and the holidays (#203)
  const TOTAL = 2600
  const logs: Record<string, unknown>[] = []
  const spotWeights = published.filter((s) => s.slug !== "naawan-bus-terminal").map((s) => ({ v: s, w: popularity.get(s.id) ?? 1 }))
  for (let i = 0; i < TOTAL; i++) {
    const day = weighted(days.map((d) => ({ v: d.date, w: d.w })))
    const s = weighted(spotWeights)
    const stay = stays.find((a) => a.spotId === s.id)
    const visitType = stay ? weighted([{ v: "TOURIST_SPOT", w: 6 }, { v: "BOTH", w: 3 }, { v: "ACCOMMODATION", w: 1 }]) : "TOURIST_SPOT"
    const group = weighted([{ v: 1, w: 2 }, { v: 2, w: 4 }, { v: int(3, 5), w: 4 }, { v: int(6, 12), w: 2 }, { v: int(13, 30), w: 0.5 }])
    const male = int(0, group)
    const o = weighted(ORIGINS)
    const at = new Date(day); at.setHours(int(7, 16), int(0, 59))
    logs.push({
      id: cuid(), spotId: visitType === "ACCOMMODATION" ? null : s.id, accommodationId: visitType === "TOURIST_SPOT" ? null : stay?.id ?? null,
      visitType, visitorName: person(), groupSize: group, maleCount: male, femaleCount: group - male,
      residence: o.residence, province: o.province, country: o.country ?? "Philippines", source: rand() < 0.8 ? "QR" : "MANUAL",
      visitPurpose: pick(["Leisure", "Family outing", "Swimming", "Sightseeing", "Team building", "Hiking"]), visitedAt: at,
    })
  }
  await insert("VisitorLog", logs)
  for (const s of published) {
    await dst.query(`update "TouristSpot" set "visitCount" = (select coalesce(sum("groupSize"),0) from "VisitorLog" where "spotId"=$1) where id=$1`, [s.id])
  }
  console.log(`Added ${logs.length} visitor check-ins over 12 months`)

  // ─── 5. Reviews and Naawan Tourism Feedback ───────────────────────────────
  // Comments fit the kind of place and are built from parts, so a year of reviews reads naturally (#203)
  type Kind = "spot" | "dining" | "stay"
  const OPEN: Record<"good" | "mid" | "bad", string[]> = {
    good: ["Highly recommended!", "We had a great time.", "Will definitely come back.", "Sulit kaayo!", "Worth the trip.", "Five stars from our family.", "Loved our visit.", "A must-visit in Naawan."],
    mid: ["Okay overall.", "Not bad.", "Decent experience.", "It was fine.", "Good, but could be better."],
    bad: ["A bit disappointing this time.", "Needs improvement.", "Not what we expected."],
  }
  const DETAIL: Record<Kind, Record<"good" | "mid" | "bad", string[]>> = {
    spot: {
      good: ["The view is beautiful, especially in the late afternoon.", "Clean surroundings and friendly staff.", "Perfect for a family day trip — the kids loved it.", "The water was clear and refreshing.", "Affordable entrance fee for what you get.", "Well-maintained cottages and clean comfort rooms.", "Great spot for photos.", "Easy to reach from the highway by habal-habal."],
      mid: ["It gets crowded on weekends.", "Parking was a bit limited.", "Some cottages need repainting.", "Bring your own food, there are few stores nearby.", "Signage going there could be clearer."],
      bad: ["The comfort rooms need more cleaning.", "The road going there is rough after the rain.", "Too crowded during the holidays.", "Some trash around the area."],
    },
    dining: {
      good: ["The food was delicious and the servings are big.", "Fresh seafood at a fair price.", "Fast service and friendly staff.", "Their grilled dishes are the best in town.", "Cozy place, good for groups.", "Great coffee and desserts."],
      mid: ["Food was good but the service was slow at lunch.", "A bit pricey for the serving size.", "Limited seats on weekends.", "Some items on the menu were not available."],
      bad: ["We waited almost an hour for our orders.", "The food was cold when served.", "The place was not very clean."],
    },
    stay: {
      good: ["Clean rooms and comfortable beds.", "Friendly staff and quick check-in.", "Good value for the price.", "Quiet place, we slept well.", "Near the beach, very convenient.", "The aircon and hot shower worked well."],
      mid: ["Room was okay but a little small.", "Wi-Fi was slow in the evening.", "Check-in took a while.", "Bathroom could be cleaner."],
      bad: ["The aircon was not cold enough.", "Noisy at night.", "The room smelled damp."],
    },
  }
  const review = (kind: Kind) => {
    const rating = weighted([{ v: 5, w: 5 }, { v: 4, w: 4 }, { v: 3, w: 2 }, { v: 2, w: 0.6 }, { v: 1, w: 0.3 }])
    const tone = rating >= 4 ? "good" : rating === 3 ? "mid" : "bad"
    const comment = rand() < 0.35 ? pick(DETAIL[kind][tone]) : `${pick(OPEN[tone])} ${pick(DETAIL[kind][tone])}`
    const at = weighted(days.map((d) => ({ v: d.date, w: d.w })))
    const approved = rand() < 0.8
    return { id: cuid(), rating, comment, sentiment: rating >= 4 ? "POSITIVE" : rating === 3 ? "NEUTRAL" : "NEGATIVE", visitorName: person(), isApproved: approved, isReviewed: approved, createdAt: at }
  }
  const spotReviews = published.filter((s) => s.slug !== "naawan-bus-terminal").flatMap((s) => Array.from({ length: int(10, 24) }, () => ({ ...review("spot"), spotId: s.id, source: "QR" })))
  await insert("Feedback", spotReviews)
  const dinings = (await dst.query(`select id from "DiningEstablishment"`)).rows
  const dReviews = dinings.flatMap((d) => Array.from({ length: int(6, 15) }, () => ({ ...review("dining"), diningId: d.id })))
  if (dReviews.length) await insert("DiningFeedback", dReviews)
  const aReviews = stays.flatMap((a) => Array.from({ length: int(6, 15) }, () => ({ ...review("stay"), accommodationId: a.id })))
  if (aReviews.length) await insert("AccommodationFeedback", aReviews)
  for (const [t, key, rows] of [["TouristSpot", "spotId", "Feedback"], ["DiningEstablishment", "diningId", "DiningFeedback"], ["Accommodation", "accommodationId", "AccommodationFeedback"]] as const) {
    await dst.query(`update "${t}" x set rating = coalesce(r.avg, 0), "reviewCount" = coalesce(r.n, 0)
      from (select "${key}" as id, round(avg(rating)::numeric, 1)::float as avg, count(*)::int as n from "${rows}" where "isApproved" group by "${key}") r where r.id = x.id`).catch(() => {})
  }
  // A year of Naawan Tourism Feedback, each message once, the newest few still unread (#203)
  const TOURISM = ["Please add more signage going to the waterfalls.", "Naawan is beautiful! Hope there will be more food stalls at the boulevard.", "The QR check-in was easy to use. Thank you!", "Suggest adding a map at the bus terminal for first-time visitors.", "More garbage bins at the beach please.", "Can you post the habal-habal fares at the terminal?", "Loved the festival! Please share the schedule earlier next year.",
    "The itinerary planner helped us plan our weekend. Salamat!", "Please improve the road going to the mountain resorts.", "More lights at the boulevard at night would be safer.", "We enjoyed the sunset at the boulevard. Very relaxing.", "Hope there will be a tourist information desk at the town hall.", "The fares listed on the website matched what we paid. Very helpful.", "Add more parking near the beach resorts during weekends.", "Please post the opening hours of the waterfalls at the entrance.", "Friendly people everywhere we went. We'll be back!",
    "Can you add more pictures of the accommodations on the website?", "Suggest a shuttle from the bus terminal to the resorts on holidays.", "Clean beaches compared to last year. Good job!", "The QR code at one resort was faded, please replace it.", "More vegetarian options in the restaurants would be nice.", "The events page helped us catch the fireworks display.", "Please add life guards at the public beach on weekends.", "Hope the Travel Guide can include jeepney routes too.",
    "Very affordable trip for our barkada.", "Some comfort rooms at the tourist spots need water.", "Thank you for the warm welcome during the fiesta!", "Please add an English and Bisaya version of the signs.", "Nice website, easy to find the dining places.", "Suggest a bike lane along the national highway."]
  const feedbackDates = TOURISM.map(() => weighted(days.map((d) => ({ v: d.date, w: d.w })))).sort((a, b) => b.getTime() - a.getTime())
  await insert("TourismFeedback", TOURISM.map((message, i) => ({ id: cuid(), message, isRead: i > 3, createdAt: feedbackDates[i] })))
  console.log(`Added ${spotReviews.length} spot, ${dReviews.length} dining and ${aReviews.length} accommodation reviews; ${TOURISM.length} tourism feedback`)

  await src.end()
  await dst.end()

  // ─── 6. Saved itineraries, made by the app's own generator ────────────────
  execFileSync("npx", ["tsx", "scripts/seed-demo-itineraries.ts"], { stdio: "inherit", env: { ...process.env, DATABASE_URL: TARGET, GEMINI_API_KEY: "" } })
  console.log("\nDemo accounts (password: DEMO_PASSWORD in .env.staging):")
  for (const u of users) console.log(`  ${u.role.padEnd(8)} ${u.email}`)
}

main().catch((e) => { console.error(e); process.exit(1) })
