/**
 * Transportation Fare Routes seeder (#222) — DEMO DATABASE ONLY.
 *
 *   pnpm demo:seed:routes            add the missing sample routes (safe to run again)
 *   pnpm demo:seed:routes --remove   remove every sample route this seeder (or the demo rebuild) added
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

type Ride = "HABAL_HABAL" | "TRICYCLE" | "BAJAJ" | "JEEPNEY" | "VAN"

// Estimated fare per person for a leg of d road-km (sample values, not official rates)
const ESTIMATE: Record<Ride, (d: number) => number> = {
  TRICYCLE: (d) => round5(15 + 7 * Math.max(0, d - 1)),
  BAJAJ: (d) => round5(15 + 6 * Math.max(0, d - 1)),
  HABAL_HABAL: (d) => round5(20 + 9 * d),
  JEEPNEY: (d) => Math.max(13, Math.round(13 + 1.8 * Math.max(0, d - 4))),
  VAN: (d) => round5(40 + 3 * d),
}

/** The rides that fit a leg, among the registered ones. */
function ridesFor(a: Spot, b: Spot, d: number, registered: Set<string>): Ride[] {
  const upland = isUpland(a) || isUpland(b)
  const wanted: Ride[] = upland ? ["HABAL_HABAL"] : d <= 8 ? ["TRICYCLE", "BAJAJ"] : ["JEEPNEY", "HABAL_HABAL"]
  // A long coastal ride by van only where a van is registered
  if (!upland && d > 8) wanted.push("VAN")
  const fit = wanted.filter((r) => registered.has(r))
  // Upland with no habal-habal registered: no made-up alternative
  return fit
}

export async function seedFareRoutes(db: Db, log = console.log) {
  const spots = await loadSpots(db)
  const locations = spots.filter((s) => s.status === "PUBLISHED" || s.slug === TERMINAL_SLUG)
  const existing = await db.q<{ fromSpotId: string; toSpotId: string; transportType: string; id: string; isActive: boolean }>(
    `select id, "fromSpotId", "toSpotId", "transportType", "isActive" from "TransportRoute"`)
  // Registered ride types: those of the real routes (not sample ones); fall back to all active routes
  const real = existing.filter((r) => !r.id.startsWith(TAG) && r.isActive)
  const registered = new Set((real.length ? real : existing.filter((r) => r.isActive)).map((r) => r.transportType))
  registered.delete("WALKING")
  const have = new Set(existing.flatMap((r) => [`${r.fromSpotId}>${r.toSpotId}>${r.transportType}`, `${r.toSpotId}>${r.fromSpotId}>${r.transportType}`]))

  // Sample routes (never registered ones) whose ride doesn't fit the leg — e.g. a Bajaj up to an
  // upland spot from an older seed — are taken out, so the itinerary never prices such a ride
  const byId = new Map(spots.map((s) => [s.id, s]))
  const unfit = existing.filter((r) => {
    if (!r.id.startsWith(TAG)) return false
    const a = byId.get(r.fromSpotId), b = byId.get(r.toSpotId)
    return !a || !b || !ridesFor(a, b, roadKm(a, b), registered).includes(r.transportType as Ride)
  })
  for (const r of unfit) {
    have.delete(`${r.fromSpotId}>${r.toSpotId}>${r.transportType}`)
    have.delete(`${r.toSpotId}>${r.fromSpotId}>${r.transportType}`)
  }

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
    if (unfit.length) await db.q(`delete from "TransportRoute" where id = any($1)`, [unfit.map((r) => r.id)])
    for (const r of rows) {
      await db.q(`insert into "TransportRoute"(id, "fromSpotId", "toSpotId", "transportType", fare, "isBidirectional", "isActive", "updatedAt") values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [r.id, r.fromSpotId, r.toSpotId, r.transportType, r.fare, r.isBidirectional, r.isActive, r.updatedAt])
    }
  })
  const total = (await db.q<{ n: string }>(`select count(*) n from "TransportRoute"`))[0].n
  log(`Fare routes: registered ride types ${[...registered].join(", ")}; ${locations.length} locations; added ${rows.length} estimated routes, took out ${unfit.length} sample routes with a ride that doesn't fit (${total} in all)`)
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
