/**
 * Shared helpers for the demo seeders (#221–#223).
 *
 * Every seeder here writes ONLY to the demo database (Supabase project egnqrzzktcngwmxskngx) and
 * refuses any other target, including the live one. Credentials come from .env.staging (never
 * committed): DEMO_DIRECT_URL and DEMO_PASSWORD.
 *
 * Rows a seeder adds get ids starting with "demo" (lib/demo-records.ts), so they can be told apart
 * from copied real records, labeled as samples in the admin, and removed again with --remove.
 */
import { readFileSync } from "node:fs"
import { randomUUID } from "node:crypto"
import { Client } from "pg"

export const DEMO_REF = "egnqrzzktcngwmxskngx"
const PROD_REF = "kwevwqvplcppriesgajo"
export const TAG = "demo"
export const TERMINAL_SLUG = "naawan-bus-terminal"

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
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? staging.DEMO_PASSWORD

export type Db = { q: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>; end: () => Promise<void> }

/** The demo database, or exit: any other target (the live site above all) is refused. */
export async function connectDemo(): Promise<Db> {
  const url = process.env.DEMO_DIRECT_URL ?? staging.DEMO_DIRECT_URL
  if (!url || !url.includes(DEMO_REF) || url.includes(PROD_REF)) {
    console.error("Refusing: DEMO_DIRECT_URL must point at the demo Supabase project only.")
    process.exit(1)
  }
  const c = new Client({ connectionString: url })
  await c.connect()
  return { q: async (sql, params = []) => (await c.query(sql, params)).rows, end: () => c.end() }
}

/** Runs fn in one transaction: all of it lands, or none of it. */
export async function inTransaction<T>(db: Db, fn: () => Promise<T>): Promise<T> {
  await db.q("begin")
  try {
    const out = await fn()
    await db.q("commit")
    return out
  } catch (e) {
    await db.q("rollback")
    throw e
  }
}

// Deterministic randomness, so a re-run produces the same sample values
export function seeded(start: number) {
  let s = start
  const rand = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 }
  return {
    rand,
    int: (a: number, b: number) => a + Math.floor(rand() * (b - a + 1)),
    pick: <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)],
  }
}

export const sampleId = () => TAG + randomUUID().replace(/-/g, "").slice(0, 21)
export const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5)

export type Point = { lat: number; lng: number }
export function km(a: Point, b: Point) {
  const R = 6371, rad = (d: number) => (d * Math.PI) / 180
  const x = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x))
}
/** Roads in Naawan wind more than a straight line: about 1.3× the straight-line distance. */
export const roadKm = (a: Point, b: Point) => Math.round(km(a, b) * 1.3 * 10) / 10

/** Spots reached by habal-habal (upland: mountains, falls, springs, camps), not by tricycle. */
export const isUpland = (s: { category: string | null; name: string; lat: number }) =>
  s.lat < 8.415 || /mountain|waterfall|falls|spring|camp|peak|ridge|hilltop|cascade/i.test(`${s.category ?? ""} ${s.name}`)

export type Spot = { id: string; name: string; slug: string; lat: number; lng: number; barangay: string | null; status: string; category: string | null }

export async function loadSpots(db: Db): Promise<Spot[]> {
  return db.q<Spot>(`select s.id, s.name, s.slug, s.lat, s.lng, s.barangay, s.status, c.name as category
    from "TouristSpot" s left join "Category" c on c.id = s."categoryId" order by s.name`)
}

/** Insert rows, 200 at a time; only the columns the rows have. */
export async function insertRows(db: Db, table: string, rows: Record<string, unknown>[]) {
  if (!rows.length) return
  const cols = await db.q<{ name: string; type: string }>(
    `select column_name as name, data_type as type from information_schema.columns where table_schema = 'public' and table_name = $1`, [table])
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200)
    const names = cols.map((c) => c.name).filter((c) => chunk.some((r) => c in r))
    const params: unknown[] = []
    const values = chunk.map((r) => `(${names.map((c) => {
      const type = cols.find((x) => x.name === c)!.type
      const v = r[c]
      params.push(v != null && (type === "json" || type === "jsonb") ? JSON.stringify(v) : v ?? null)
      return `$${params.length}`
    }).join(",")})`)
    await db.q(`insert into "${table}"(${names.map((c) => `"${c}"`).join(",")}) values ${values.join(",")}`, params)
  }
}

export const args = new Set(process.argv.slice(2))
