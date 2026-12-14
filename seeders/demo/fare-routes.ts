/**
 * Transportation Fare Routes seeder (#222) — DEMO DATABASE ONLY.
 *
 *   pnpm demo:seed:routes            add the missing sample routes (safe to run again)
 *   pnpm demo:seed:routes --remove   remove every sample route this seeder (or the demo rebuild) added
 *
 * #393: the rides are the system's ride types (Motorcycle, Bajaj, Habal-habal; #379/#380). Sample
 * routes with any other ride (Tricycle, Jeepney, Van from older seeds) are deactivated, not deleted.
 *
 * What it does:
 *   - Locations: Naawan Bus Terminal, Naawan Town Hall and every published tourist spot. (Dining places
 *     and accommodations are not fare-route locations in this system: a route runs between two tourist
 *     spot records, and a stay or dining place is reached through the spot it belongs to.)
 *   - Ride types: only the ones registered in Transportation Fare Routes (the types of the real,
 *     non-sample routes). A Van, Jeepney or other type is used only if it is registered.
 *   - Which ride fits a leg: upland spots (mountains, falls, springs, camps) by habal-habal; places in
 *     town and along the coast by tricycle and Bajaj. No other connections are made up.
 *   - Every pair of locations gets each fitting ride once, priced both ways ("Both ways"), so the
 *     return trip is covered. A pair that already has that ride (either direction) is left alone, so
 *     registered fares are never changed and a re-run adds only what's missing (e.g. new spots).
 *   - Fares are ESTIMATES from the road distance (about 1.3× straight line): the admin list marks
 *     them "Estimated". Distance and time are shown from the two places' coordinates.
 */
import { args, connectDemo, inTransaction, isUpland, loadSpots, round5, roadKm, sampleId, TAG, TERMINAL_SLUG, type Db, type Spot } from "./lib"

type Ride = "HABAL_HABAL" | "TRICYCLE" | "BAJAJ" | "JEEPNEY" | "VAN" | "MOTORCYCLE"
// The ride types Add Route offers (ROUTE_FORM_TYPES, #380)
const SYSTEM_RIDES: Ride[] = ["MOTORCYCLE", "BAJAJ", "HABAL_HABAL"]

// Estimated fare per person for a leg of d road-km (sample values, not official rates)
const ESTIMATE: Record<Ride, (d: number) => number> = {
  TRICYCLE: (d) => round5(15 + 7 * Math.max(0, d - 1)),
  BAJAJ: (d) => round5(15 + 6 * Math.max(0, d - 1)),
  HABAL_HABAL: (d) => round5(20 + 9 * d),
  JEEPNEY: (d) => Math.max(13, Math.round(13 + 1.8 * Math.max(0, d - 4))),
  VAN: (d) => round5(40 + 3 * d),
  MOTORCYCLE: (d) => round5(20 + 8 * Math.max(0, d - 1)),
}

/** The rides that fit a leg, among the registered ones. */
function ridesFor(a: Spot, b: Spot, d: number, registered: Set<string>): Ride[] {
  const upland = isUpland(a) || isUpland(b)
  // Upland by habal-habal; in town and along the coast by motorcycle and Bajaj; longer coastal legs by motorcycle and habal-habal
  const wanted: Ride[] = upland ? ["HABAL_HABAL"] : d <= 8 ? ["MOTORCYCLE", "BAJAJ"] : ["MOTORCYCLE", "HABAL_HABAL"]
  return wanted.filter((r) => registered.has(r))
}

export async function seedFareRoutes(db: Db, log = console.log) {
  const spots = await loadSpots(db)
  const locations = spots.filter((s) => s.status === "PUBLISHED" || s.slug === TERMINAL_SLUG)
  const existing = await db.q<{ fromSpotId: string; toSpotId: string; transportType: string; id: string; isActive: boolean }>(
    `select id, "fromSpotId", "toSpotId", "transportType", "isActive" from "TransportRoute"`)
  const registered = new Set<string>(SYSTEM_RIDES)
  const byId = new Map(spots.map((s) => [s.id, s]))
  const fits = (r: { fromSpotId: string; toSpotId: string; transportType: string }) => {
    const a = byId.get(r.fromSpotId), b = byId.get(r.toSpotId)
    return !!a && !!b && ridesFor(a, b, roadKm(a, b), registered).includes(r.transportType as Ride)
  }
  // Sample routes (never registered ones) whose ride doesn't fit — a Tricycle from an older seed, or a
  // Bajaj up to an upland spot — are deactivated, so the itinerary never prices such a ride; a
  // deactivated sample route that fits again is reactivated instead of being added twice
  const unfit = existing.filter((r) => r.id.startsWith(TAG) && r.isActive && !fits(r))
  const revive = existing.filter((r) => r.id.startsWith(TAG) && !r.isActive && fits(r))
  const kept = existing.filter((r) => (r.isActive && !unfit.includes(r)) || revive.includes(r) || !r.id.startsWith(TAG))
  const have = new Set(kept.flatMap((r) => [`${r.fromSpotId}>${r.toSpotId}>${r.transportType}`, `${r.toSpotId}>${r.fromSpotId}>${r.transportType}`]))

  const rows: Record<string, unknown>[] = []
  for (const [i, a] of locations.entries()) {
    for (const b of locations.slice(i + 1)) {
      const d = roadKm(a, b)
      for (const ride of ridesFor(a, b, d, registered)) {
        if (have.has(`${a.id}>${b.id}>${ride}`)) continue
        // From the terminal outward reads naturally in the admin list
        const [from, to] = b.slug === TERMINAL_SLUG ? [b, a] : [a, b]
        rows.push({ id: sampleId(), fromSpotId: from.id, toSpotId: to.id, transportType: ride, fare: ESTIMATE[ride](d), isBidirectional: true, isActive: true, updatedAt: new Date() })
        have.add(`${a.id}>${b.id}>${ride}`).add(`${b.id}>${a.id}>${ride}`)
      }
    }
  }
  await inTransaction(db, async () => {
    if (unfit.length) await db.q(`update "TransportRoute" set "isActive" = false, "updatedAt" = now() where id = any($1)`, [unfit.map((r) => r.id)])
    if (revive.length) await db.q(`update "TransportRoute" set "isActive" = true, "updatedAt" = now() where id = any($1)`, [revive.map((r) => r.id)])
    for (const r of rows) {
      await db.q(`insert into "TransportRoute"(id, "fromSpotId", "toSpotId", "transportType", fare, "isBidirectional", "isActive", "updatedAt") values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [r.id, r.fromSpotId, r.toSpotId, r.transportType, r.fare, r.isBidirectional, r.isActive, r.updatedAt])
    }
  })
  const total = (await db.q<{ n: string }>(`select count(*) n from "TransportRoute"`))[0].n
  log(`Fare routes: ride types ${[...registered].join(", ")}; ${locations.length} locations; added ${rows.length} estimated routes, deactivated ${unfit.length} and reactivated ${revive.length} sample routes (${total} in all)`)
  return rows.length
}

export async function removeFareRoutes(db: Db, log = console.log) {
  const n = (await db.q(`delete from "TransportRoute" where id like '${TAG}%' returning id`)).length
  log(`Fare routes: removed ${n} sample routes (registered routes kept)`)
}

if (process.argv[1]?.endsWith("fare-routes.ts")) {
  (async () => {
    const db = await connectDemo()
    if (args.has("--remove")) await removeFareRoutes(db)
    else await seedFareRoutes(db)
    await db.end()
  })().catch((e) => { console.error(e); process.exit(1) })
}
