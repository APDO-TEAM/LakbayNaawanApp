/**
 * All demo seeders in order (#221–#223) — DEMO DATABASE ONLY. Adds to what's there; safe to re-run.
 *
 *   pnpm demo:seed            establishments → fare routes → travel guides
 *   pnpm demo:seed --remove   take out everything the seeders added (copied real records stay)
 */
import { args, connectDemo } from "./lib"
import { removeEstablishments, seedEstablishments } from "./establishments"
import { removeFareRoutes, seedFareRoutes } from "./fare-routes"
import { removeTravelGuides, seedTravelGuides } from "./travel-guides"

(async () => {
  const db = await connectDemo()
  if (args.has("--remove")) {
    await removeTravelGuides(db)
    await removeFareRoutes(db)
    await removeEstablishments(db)
  } else {
    // New spots first, so they get fare routes, and routes before guides, which take their fares
    await seedEstablishments(db)
    await seedFareRoutes(db)
    await seedTravelGuides(db)
  }
  await db.end()
})().catch((e) => { console.error(e); process.exit(1) })
