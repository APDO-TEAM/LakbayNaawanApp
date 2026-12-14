/**
 * Tourist Accounts were removed (#241). Existing tourist users are set INACTIVE — never deleted —
 * so their records stay in the database. Staff accounts are not touched.
 *
 *   npx tsx --env-file=.env.local scripts/deactivate-tourist-accounts.ts            # database in DATABASE_URL
 *   DATABASE_URL=<demo> npx tsx scripts/deactivate-tourist-accounts.ts
 */
import { Client } from "pg"

async function main() {
  const url = process.env.DATABASE_URL
  if (!url) { console.error("Set DATABASE_URL"); process.exit(1) }
  const db = new Client({ connectionString: url })
  await db.connect()
  const r = await db.query(`update "User" set status = 'INACTIVE', "updatedAt" = now() where role = 'TOURIST' and status = 'ACTIVE' returning id`)
  const total = (await db.query(`select count(*)::int n from "User" where role = 'TOURIST'`)).rows[0].n
  console.log(`Deactivated ${r.rowCount} tourist accounts (${total} tourist accounts kept, all inactive)`)
  await db.end()
}

main().catch((e) => { console.error(e); process.exit(1) })
