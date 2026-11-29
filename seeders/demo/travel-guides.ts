/**
 * Travel Guide seeder (#223) — DEMO DATABASE ONLY.
 *
 *   pnpm demo:seed:guides            add or refresh the sample Travel Guides (safe to run again)
 *   pnpm demo:seed:guides --remove   remove the sample Travel Guides
 *
 * For every published tourist spot it makes the guide from Naawan Bus Terminal, from the spot's own
 * location and the registered Transportation Fare Routes (run `pnpm demo:seed:routes` first):
 *   - the ride is the registered route from the terminal to the spot: habal-habal for upland spots,
 *     the cheaper of motorcycle and Bajaj in town, the ride the itinerary prices by default (#393); its fare is linked, so a fare change in Fare Routes shows here too
 *   - the direction (along the national highway, inland toward the spot's barangay) and the distance
 *     and time come from the coordinates; no roads, landmarks or transfers are made up
 *   - short instruction lines, numbered on the tourist's side (#239): take the ride, tell the driver
 *     where you're going, get off at the entrance
 *   - no registered route to the spot → the step has no fare ("Fare Not Available") and the guide is
 *     saved as Needs Review (inactive): it shows in Admin → Travel Guide but not on the public page
 *     until an admin completes and activates it
 * Guides are kept as they are when they're real (copied from the live site; only a missing travel time
 * is filled) or when an admin has edited a sample guide since it was seeded. Sample guides are
 * otherwise regenerated, so a re-run picks up new spots and new routes without duplicates.
 */
import { args, connectDemo, inTransaction, isUpland, loadSpots, roadKm, sampleId, TAG, TERMINAL_SLUG, type Db, type Spot } from "./lib"

const LABEL: Record<string, string> = { MOTORCYCLE: "motorcycle", HABAL_HABAL: "habal-habal", TRICYCLE: "tricycle", BAJAJ: "Bajaj", JEEPNEY: "jeepney", VAN: "van" }

function compass(from: Spot, to: Spot) {
  const deg = (Math.atan2(to.lng - from.lng, to.lat - from.lat) * 180) / Math.PI
  return ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(((deg + 360) % 360) / 45) % 8]
}

export function guideFor(terminal: Spot, spot: Spot, ride: string | null) {
  const d = roadKm(terminal, spot)
  const upland = isUpland(spot)
  const minutes = Math.round((d / (upland ? 20 : 25)) * 60) + 5
  const brgy = spot.barangay ? `Brgy. ${spot.barangay}` : "the spot's barangay"
  const way = d < 1.5
    ? `a short way to ${brgy}`
    : upland
      ? `${compass(terminal, spot)}, inland toward ${brgy}`
      : Math.abs(spot.lat - terminal.lat) < 0.012
        ? `${spot.lng > terminal.lng ? "east" : "west"} along the national highway to ${brgy}`
        : `${compass(terminal, spot)} toward ${brgy}`
  const dropOff = upland ? `${spot.name} entrance` : spot.name
  // The editor's format (#239): one instruction per line, numbered on the tourist's side
  const instruction = [
    `From Naawan Bus Terminal, take a ${ride ? LABEL[ride] ?? ride : "local ride"} ${way}.`,
    `Tell the driver you're going to ${spot.name}${spot.barangay ? ` in Brgy. ${spot.barangay}` : ""}.`,
    `Get off at ${dropOff}.`,
  ].join("\n")
  return { instruction, dropOff, minutes, travelTime: `${minutes}–${minutes + 10} minutes` }
}

export async function seedTravelGuides(db: Db, log = console.log) {
  const spots = await loadSpots(db)
  const terminal = spots.find((s) => s.slug === TERMINAL_SLUG)
  if (!terminal) { log("Travel Guides: no Naawan Bus Terminal record; nothing to do"); return }
  const published = spots.filter((s) => s.status === "PUBLISHED" && s.slug !== TERMINAL_SLUG)
  const guides = await db.q<{ id: string; spotId: string; estimatedTravelTime: string | null; edited: boolean }>(
    `select id, "spotId", "estimatedTravelTime", ("updatedAt" - "createdAt") > interval '1 minute' as edited from "SpotTravelGuide"`)
  const routes = await db.q<{ id: string; fromSpotId: string; toSpotId: string; transportType: string; fare: number }>(
    `select id, "fromSpotId", "toSpotId", "transportType", fare from "TransportRoute" where "isActive" and ("fromSpotId" = $1 or "toSpotId" = $1)`, [terminal.id])
  const byGuide = new Map(guides.map((g) => [g.spotId, g]))

  let added = 0, refreshed = 0, kept = 0, needsReview = 0, timesFilled = 0
  await inTransaction(db, async () => {
    for (const s of published) {
      const g = byGuide.get(s.id)
      if (g && (!g.id.startsWith(TAG) || g.edited)) {
        // A real guide (or an admin-edited one) is kept; only a missing travel time is filled in
        if (!g.estimatedTravelTime) {
          await db.q(`update "SpotTravelGuide" set "estimatedTravelTime" = $2 where id = $1`, [g.id, guideFor(terminal, s, null).travelTime])
          timesFilled++
        }
        kept++
        continue
      }
      // The registered ride from the terminal: habal-habal up to upland spots, else the cheapest in-town ride
      // #393: the system's ride types; the cheapest one, which is also the ride the itinerary prices by default
      const prefer = isUpland(s) ? ["HABAL_HABAL"] : ["MOTORCYCLE", "BAJAJ"]
      const route = routes.filter((r) => (r.fromSpotId === s.id || r.toSpotId === s.id) && prefer.includes(r.transportType)).sort((a, b) => a.fare - b.fare)[0] ?? null
      const plan = guideFor(terminal, s, route?.transportType ?? (isUpland(s) ? "HABAL_HABAL" : "MOTORCYCLE"))
      if (g) { await db.q(`delete from "SpotTravelGuide" where id = $1`, [g.id]); refreshed++ } else added++
      const gid = sampleId()
      // Needs Review (inactive) when there's no registered route to take its fare from
      await db.q(`insert into "SpotTravelGuide"(id, "spotId", "estimatedTravelTime", "isActive", "updatedAt") values ($1,$2,$3,$4,now())`,
        [gid, s.id, plan.travelTime, !!route])
      if (!route) needsReview++
      await db.q(`insert into "SpotTravelGuideStep"(id, "guideId", "order", "transportType", instruction, "boardingLocation", "dropOffLocation", "fareRouteId", fare)
        values ($1,$2,1,$3,$4,'Naawan Bus Terminal',$5,$6,null)`,
        [sampleId(), gid, route?.transportType ?? (isUpland(s) ? "HABAL_HABAL" : "MOTORCYCLE"), plan.instruction, plan.dropOff, route?.id ?? null])
    }
  })
  // #393: a kept guide's step whose ride is no longer offered (Tricycle) or whose fare route was
  // deactivated is moved to the active system ride on the same leg; the rest of the guide is untouched
  const stale = await db.q<{ id: string; instruction: string; transportType: string; fromSpotId: string; toSpotId: string }>(
    `select st.id, st.instruction, st."transportType", r."fromSpotId", r."toSpotId" from "SpotTravelGuideStep" st
       join "TransportRoute" r on r.id = st."fareRouteId" where not r."isActive" or st."transportType" = 'TRICYCLE'`)
  let relinked = 0
  for (const st of stale) {
    const [r] = await db.q<{ id: string; transportType: string }>(
      `select id, "transportType" from "TransportRoute" where "isActive" and "transportType" in ('MOTORCYCLE','BAJAJ','HABAL_HABAL')
         and (("fromSpotId" = $1 and "toSpotId" = $2) or ("fromSpotId" = $2 and "toSpotId" = $1))
       order by fare limit 1`, [st.fromSpotId, st.toSpotId])
    if (!r) continue
    const instruction = st.instruction.replace(new RegExp(`\\b${LABEL[st.transportType] ?? st.transportType}\\b`, "gi"), LABEL[r.transportType])
    await db.q(`update "SpotTravelGuideStep" set "fareRouteId" = $2, "transportType" = $3, instruction = $4 where id = $1`, [st.id, r.id, r.transportType, instruction])
    relinked++
  }
  // …and no instruction still tells tourists to take a tricycle
  relinked += (await db.q(`update "SpotTravelGuideStep" set instruction = regexp_replace(instruction, '\\m[Tt]ricycle\\M', 'motorcycle', 'g')
    where instruction ~* '\\mtricycle\\M' returning id`)).length
  log(`Travel Guides: ${published.length} published spots; added ${added}, refreshed ${refreshed} sample guides, kept ${kept} real or edited guides (filled ${timesFilled} missing travel times); ${needsReview} need review (no registered route); moved ${relinked} steps off a ride that's no longer offered`)
}

export async function removeTravelGuides(db: Db, log = console.log) {
  const n = (await db.q(`delete from "SpotTravelGuide" where id like '${TAG}%' returning id`)).length
  log(`Travel Guides: removed ${n} sample guides (real guides kept)`)
}

if (process.argv[1]?.endsWith("travel-guides.ts")) {
  (async () => {
    const db = await connectDemo()
    if (args.has("--remove")) await removeTravelGuides(db)
    else await seedTravelGuides(db)
    await db.end()
  })().catch((e) => { console.error(e); process.exit(1) })
}
