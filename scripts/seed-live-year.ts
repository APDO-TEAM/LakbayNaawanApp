/**
 * One year of sample records on the LIVE site (#209), approved by the project lead so the adviser
 * can measure how the system handles a year of data.
 *
 *   pnpm db:seed:live --live            add the year (stops if it was already added)
 *   pnpm db:seed:live --live --remove   remove exactly those records again
 *
 * Adds only — nothing existing is changed or deleted:
 *   visitor check-ins, tourist spot / dining / accommodation reviews, Naawan Tourism Feedback
 * Not touched: fares, entrance fees, opening hours, Travel Guides (tourists budget with them).
 * Every added row's id starts with "seed_", so --remove deletes exactly these rows. Reviews are
 * already approved (no review queue or notification for real managers). Spot visit counts go up by
 * the added headcount and down by the same on --remove. Ratings are recomputed from approved reviews
 * (as the app does) after adding; the ratings from before are saved to .seed-live-backup.json and
 * restored exactly on --remove.
 *
 * Target: DATABASE_URL from .env.local — must be the live Supabase project.
 */
import { existsSync, readFileSync, unlinkSync, writeFileSync } from "node:fs"
import { randomUUID } from "node:crypto"
import { Client } from "pg"
import { yearOfRecords } from "./lib/year-of-records"

const PROD_REF = "kwevwqvplcppriesgajo"
const TAG = "seed_"
// The ratings and review counts as they were before the year was added; --remove puts them back exactly
const BACKUP = ".seed-live-backup.json"
const TABLES = ["VisitorLog", "Feedback", "DiningFeedback", "AccommodationFeedback", "TourismFeedback"] as const
const RATED = [["TouristSpot", "spotId", "Feedback"], ["DiningEstablishment", "diningId", "DiningFeedback"], ["Accommodation", "accommodationId", "AccommodationFeedback"]] as const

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

const args = new Set(process.argv.slice(2))
const URL = process.env.LIVE_DATABASE_URL ?? envFile(".env.local").DATABASE_URL
if (!args.has("--live")) { console.error("Refusing: this writes to the LIVE site. Re-run with --live."); process.exit(1) }
if (!URL?.includes(PROD_REF)) { console.error("Refusing: DATABASE_URL is not the live Supabase project."); process.exit(1) }

let seed = 209
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const cuid = () => TAG + randomUUID().replace(/-/g, "").slice(0, 20)

async function main() {
  const db = new Client({ connectionString: URL })
  await db.connect()
  const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query(sql, p)).rows as T[]
  // One query at a time: a pg client runs queries in sequence
  const tagged = async () => {
    const out: Record<string, number> = {}
    for (const t of TABLES) out[t] = Number((await q<{ n: string }>(`select count(*) n from "${t}" where id like 'seed\\_%'`))[0].n)
    return out
  }

  const recomputeRatings = async () => {
    for (const [t, key, rows] of RATED) {
      await q(`update "${t}" x set rating = coalesce(r.avg, 0), "reviewCount" = coalesce(r.n, 0)
        from (select y.id, round(avg(f.rating)::numeric, 1)::float as avg, count(f.id)::int as n
              from "${t}" y left join "${rows}" f on f."${key}" = y.id and f."isApproved" group by y.id) r
        where r.id = x.id`)
    }
  }

  if (args.has("--remove")) {
    // Spot visit counts go back down by exactly the headcount that was added
    await q(`update "TouristSpot" s set "visitCount" = greatest(0, s."visitCount" - v.n)
      from (select "spotId", sum("groupSize")::int n from "VisitorLog" where id like 'seed\\_%' and "spotId" is not null group by "spotId") v where v."spotId" = s.id`)
    const before = await tagged()
    for (const t of TABLES) await q(`delete from "${t}" where id like 'seed\\_%'`)
    if (existsSync(BACKUP)) {
      const saved = JSON.parse(readFileSync(BACKUP, "utf8")) as Record<string, { id: string; rating: number; reviewCount: number }[]>
      for (const [t] of RATED) for (const r of saved[t] ?? []) await q(`update "${t}" set rating = $2, "reviewCount" = $3 where id = $1`, [r.id, r.rating, r.reviewCount])
      unlinkSync(BACKUP)
      console.log("Ratings restored from", BACKUP)
    } else {
      await recomputeRatings()
      console.warn(`No ${BACKUP}: ratings recomputed from approved reviews instead.`)
    }
    console.log("Removed:", before)
    await db.end()
    return
  }

  const existing = await tagged()
  if (Object.values(existing).some((n) => Number(n) > 0)) {
    console.error("The year of sample records is already on the live site:", existing, "\nRun with --remove first to replace it.")
    process.exit(1)
  }

  if (existsSync(BACKUP)) { console.error(`${BACKUP} already exists — remove the earlier year first.`); process.exit(1) }
  const saved: Record<string, unknown[]> = {}
  for (const [t] of RATED) saved[t] = await q(`select id, name, rating, "reviewCount" from "${t}" order by name`)
  writeFileSync(BACKUP, JSON.stringify(saved, null, 2))
  console.log(`Saved the current ratings to ${BACKUP}`)

  const published = await q<{ id: string; slug: string }>(`select id, slug from "TouristSpot" where status = 'PUBLISHED'`)
  const stays = await q<{ id: string; spotId: string | null }>(`select id, "spotId" from "Accommodation" where status = 'PUBLISHED'`)
  const dinings = await q<{ id: string }>(`select id from "DiningEstablishment" where availability <> 'UNAVAILABLE'`).catch(() => q<{ id: string }>(`select id from "DiningEstablishment"`))
  const year = yearOfRecords({ published, stays, dinings, rand, cuid, approvedShare: 1 })

  // Column types for the generic insert
  const cols = new Map<string, { name: string; type: string }[]>()
  for (const t of TABLES) cols.set(t, await q<{ name: string; type: string }>(`select column_name as name, data_type as type from information_schema.columns where table_schema = 'public' and table_name = $1`, [t]))
  const insert = async (t: (typeof TABLES)[number], rows: Record<string, unknown>[]) => {
    const tc = cols.get(t)!
    for (let i = 0; i < rows.length; i += 200) {
      const chunk = rows.slice(i, i + 200)
      const names = tc.map((c) => c.name).filter((c) => chunk.some((r) => c in r))
      const params: unknown[] = []
      const values = chunk.map((r) => `(${names.map((c) => { params.push(r[c] ?? null); return `$${params.length}` }).join(",")})`)
      await q(`insert into "${t}"(${names.map((c) => `"${c}"`).join(",")}) values ${values.join(",")}`, params)
    }
  }

  // One transaction: all of it lands, or none of it
  await q("begin")
  try {
    await insert("VisitorLog", year.visitorLogs)
    await insert("Feedback", year.spotReviews)
    if (year.diningReviews.length) await insert("DiningFeedback", year.diningReviews)
    if (year.stayReviews.length) await insert("AccommodationFeedback", year.stayReviews)
    await insert("TourismFeedback", year.tourismFeedback)
    await q(`update "TouristSpot" s set "visitCount" = s."visitCount" + v.n
      from (select "spotId", sum("groupSize")::int n from "VisitorLog" where id like 'seed\\_%' and "spotId" is not null group by "spotId") v where v."spotId" = s.id`)
    await recomputeRatings()
    await q("commit")
  } catch (err) {
    await q("rollback")
    throw err
  }
  console.log("Added to the live site:", await tagged())
  await db.end()
}

main().catch((e) => { console.error(e); process.exit(1) })
