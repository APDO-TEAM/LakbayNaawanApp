// Opens every page once (signed in where needed) so the dev server compiles them all before
// the suite starts — a first-time compile on a slow machine can outlast a test's timeouts.
// Usage: node tests/e2e/support/warmup.mjs   (env: E2E_SPOT_MANAGER_EMAIL / _PASSWORD)
import { chromium } from "@playwright/test"
import { readdirSync, statSync } from "fs"
import { join } from "path"

const BASE = process.env.BASE_URL ?? "http://localhost:3000"
const routes = []
;(function walk(dir, url) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (!statSync(p).isDirectory()) { if (name === "page.tsx") routes.push(url || "/"); continue }
    if (name.startsWith("[") || name.startsWith("_") || name === "api") continue // dynamic pages need real ids
    walk(p, name.startsWith("(") ? url : `${url}/${name}`)
  }
})("app", "")

const browser = await chromium.launch()
async function visit(paths, login) {
  const page = await (await browser.newContext()).newPage()
  if (login) {
    await page.goto(`${BASE}/admin/login`, { timeout: 180_000 })
    await page.locator("#email").fill(login.email)
    await page.locator("#password").fill(login.password)
    await page.locator('button[type="submit"]').first().click()
    await page.waitForURL(/\/(admin|manager)(?!\/login)/, { timeout: 180_000 }).catch(() => {})
  }
  for (const r of paths) {
    const t = Date.now()
    await page.goto(`${BASE}${r}`, { timeout: 180_000, waitUntil: "load" }).catch(() => {})
    console.log(`${String(Date.now() - t).padStart(6)} ms  ${r}`)
  }
  await page.context().close()
}
await visit(routes.filter((r) => !r.startsWith("/admin") && !r.startsWith("/manager")))
await visit(routes.filter((r) => r.startsWith("/admin")), { email: process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph", password: process.env.E2E_ADMIN_PASSWORD ?? "Admin123!" })
if (process.env.E2E_SPOT_MANAGER_EMAIL)
  await visit(routes.filter((r) => r.startsWith("/manager")), { email: process.env.E2E_SPOT_MANAGER_EMAIL, password: process.env.E2E_SPOT_MANAGER_PASSWORD })
await browser.close()
console.log(`warmed ${routes.length} routes`)
