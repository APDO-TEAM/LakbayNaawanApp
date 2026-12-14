import { test, expect, type Page } from "@playwright/test"

/**
 * Feature walkthroughs that capture screenshots as ticket evidence.
 * Read-only: nothing is saved or submitted.
 * Run: EVIDENCE_DIR=/some/dir npx playwright test tests/e2e/evidence.spec.ts
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000"
// #246: only Admin-approved Things to Do are public; on the demo database the sample spots' are approved
const TTD_SPOT = process.env.E2E_DEMO
  ? { slug: "mapulog-pine-ridge-campsite-sample", name: "Mapulog Pine Ridge Campsite (Sample)" }
  : { slug: "beat-naawan-resort", name: "BEAT Naawan Resort" }
const OUT = process.env.EVIDENCE_DIR ?? "test-results/evidence"

test.use({ viewport: { width: 1440, height: 900 } })

// Waits for visible images to finish loading so evidence shots aren't blank.
async function imagesLoaded(page: Page) {
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 30_000 }).catch(() => {})
}
const shot = async (page: Page, name: string, fullPage = false) => {
  await imagesLoaded(page)
  return page.screenshot({ path: `${OUT}/${name}.png`, fullPage })
}

/** Tourist Account profile menu (#192): My Profile, or Sign Out after its confirmation. */
/** Opens every destination's How to Get There panel (#214: the ride details live inside it). */
async function openRides(page: Page) {
  const closed = page.getByRole("main").locator("details:not([open]) > summary", { hasText: "How to Get There" })
  for (let n = await closed.count(); n > 0; n--) await closed.first().click()
}

// ── The unified Plan My Itinerary pop-up (#162) ──
async function openPlanner(page: Page, method: "Ready-Made Itinerary" | "Choose My Tourist Spots") {
  await page.goto(`${BASE}/itinerary`)
  await page.getByRole("button", { name: /Plan My Itinerary/ }).click({ timeout: 60_000 })
  await page.getByRole("dialog").getByRole("article", { name: method }).getByRole("button", { name: /Continue/ }).click() // #217
}

// Trip length for the next fillRestAndGenerate (the panels come after the theme now)
const pendingDays = new WeakMap<Page, number>()
async function pickDateAndDays(page: Page, days: number) {
  pendingDays.set(page, days)
}

/** Ready-Made (#265): Trip Details → Next → Route Order Preference → Generate My Itinerary. */
async function generateReady(page: Page, order: "Nearby First" | "Farthest First" = "Nearby First") {
  const dlg = page.getByRole("dialog")
  await dlg.getByRole("button", { name: "Next" }).click()
  await expect(dlg.getByRole("radiogroup", { name: "Route Order Preference" })).toBeVisible()
  await dlg.getByRole("radio", { name: order }).click()
  await dlg.getByRole("button", { name: "Generate My Itinerary" }).click()
}

/** #317 Step 2: after the daily selections, Schedule & Visit Time → Step 3 Preferences, then Finalize → Yes, Finalize. */
async function fillPanels(page: Page, o: { meals?: boolean; budget?: string; priority?: "Nearby First" | "Farthest First" } & { days?: number } = {}) {
  const dlg = page.getByRole("dialog")
  const next = dlg.getByRole("button", { name: /Next: Preferences/ })
  await expect(next).toBeEnabled({ timeout: 90_000 }) // the schedule is ready
  await next.click()
  await expect(dlg.getByRole("region", { name: "Route Order Preference" })).toBeVisible()
  if (o.priority) await dlg.getByRole("radio", { name: o.priority, exact: true }).click()
  if (o.meals) await dlg.getByRole("switch", { name: /Include Nearby Meal Recommendations/ }).click()
  if (o.budget) {
    await dlg.getByRole("button", { name: /More Preferences/ }).click()
    await dlg.getByLabel(/Total trip budget/).fill(o.budget)
  }
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
}

/** #317 Step 2: the spots of each day (2 to 4 a day), Day 1 first, then Review Schedule. */
async function chooseDays(page: Page, perDay: string[][]) {
  const dlg = page.getByRole("dialog")
  const search = dlg.getByRole("textbox", { name: "Search tourist spots" })
  for (let d = 0; d < perDay.length; d++) {
    await expect(dlg.getByText(`Choose Tourist Spots for Day ${d + 1}`)).toBeVisible({ timeout: 60_000 })
    for (const spot of perDay[d]) {
      await search.fill(spot, { timeout: 60_000 })
      const b = dlg.getByRole("button", { name: spot, exact: true })
      if ((await b.getAttribute("aria-pressed")) !== "true") await b.click()
    }
    await search.fill("")
    await dlg.getByRole("button", { name: d < perDay.length - 1 ? `Next: Day ${d + 2}` : "Review Schedule" }).click()
  }
  await expect(dlg.getByRole("region", { name: "Schedule & Visit Time" })).toBeVisible({ timeout: 60_000 })
}

/** #317 Step 1 "Trip Details" (days), then the spots spread over the days, then Review Schedule. */
async function pickSpots(page: Page, spots: string[], o: { days?: number } = {}) {
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("region", { name: "Trip Details" })).toBeVisible({ timeout: 60_000 })
  const days = o.days ?? 1
  await dlg.getByLabel("Number of Days").selectOption(String(days))
  await dlg.getByRole("button", { name: /Next: Tourist Spots/ }).click()
  const per = Math.ceil(spots.length / days)
  await chooseDays(page, Array.from({ length: days }, (_, d) => spots.slice(d * per, (d + 1) * per)))
}

/** #317: walks through the daily selections kept from a plan (adding spots to a day with fewer than 2) to Schedule & Visit Time */
async function throughDays(page: Page) {
  const dlg = page.getByRole("dialog")
  for (let d = 1; d <= 7; d++) {
    await expect(dlg.getByText(`Choose Tourist Spots for Day ${d}`)).toBeVisible({ timeout: 60_000 })
    const grid = dlg.getByRole("group", { name: "Available tourist spots" })
    while (Number((await dlg.getByRole("status", { name: "Selected for this day" }).innerText()).match(/: (\d+) spot/)![1]) < 2)
      await grid.locator('button[aria-pressed="false"]:not([disabled])').first().click()
    const review = dlg.getByRole("button", { name: "Review Schedule" })
    if (await review.count()) { await review.click(); break }
    await dlg.getByRole("button", { name: `Next: Day ${d + 1}` }).click()
  }
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
}

/** Meal recommendations on (ready-made plans start with them on, #408) */
async function mealsOn(dlg: ReturnType<Page["getByRole"]>) {
  const sw = dlg.getByRole("switch", { name: /Include Nearby Meal Recommendations/ })
  if (!(await sw.isChecked())) await sw.click()
  await expect(sw).toBeChecked()
}

/** A ready-made theme personalized: the given days with overnight stay, meals and a ₱30,000 budget. */
async function fillRestAndGenerate(page: Page, theme: RegExp = /Complete Tourism Circuit/i) {
  const dlg = page.getByRole("dialog")
  await dlg.getByRole("button", { name: theme }).first().click({ timeout: 60_000 })
  // Ready-Made: the trip details come right after the theme (#243)
  const days = pendingDays.get(page) ?? 1
  await dlg.getByLabel("Number of Days").selectOption(String(days), { timeout: 60_000 })
  if (days > 1) await dlg.getByRole("button", { name: "Stay overnight: Yes" }).click()
  await generateReady(page)
  // Personalize This Trip: Tourist Spots (each day, then the schedule) → Preferences (the trip details are kept)
  await page.getByRole("region", { name: "Itinerary header" }).getByRole("button", { name: "Personalize This Trip" }).click({ timeout: 90_000 })
  await throughDays(page)
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click({ timeout: 60_000 })
  await expect(dlg.getByRole("region", { name: "Preferred Transportation" })).toBeVisible()
  await expect(dlg.getByRole("region", { name: "Route Order Preference" })).toHaveCount(0) // chosen in the Ready-Made flow (#265)
  await mealsOn(dlg) // ready-made plans have meals on by default (#408)
  await dlg.getByRole("button", { name: /More Preferences/ }).click()
  await dlg.getByLabel(/Total trip budget/).fill("30000")
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
}

/** Confirms the shared confirmation panel (Revision Report v3 §1.2). */
async function confirmPanel(page: Page, confirmLabel: string) {
  const panel = page.getByRole("dialog")
  await expect(panel.getByRole("button", { name: confirmLabel })).toBeVisible()
  await expect(panel.getByRole("button", { name: "Cancel" })).toBeVisible()
  await panel.getByRole("button", { name: confirmLabel }).click()
  await expect(panel).toBeHidden({ timeout: 20_000 })
}

/** #324: the province is chosen from the searchable list */
/** #329: pin a spot inside Naawan on the form's map; the address fills itself in */
async function pinOnMap(page: Page, dx = 10, dy = 10) {
  const map = page.locator(".leaflet-container").first()
  await map.scrollIntoViewIfNeeded()
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  const box = (await map.boundingBox())!
  await page.mouse.click(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy)
  await expect(page.locator("#address")).toHaveValue(/Brgy\. .+, Naawan, Misamis Oriental/, { timeout: 30_000 })
}

async function pickProvince(scope: Page | ReturnType<Page["locator"]>, id = "province", name = "Misamis Oriental") {
  const box = scope.locator(`#${id}`)
  await box.click()
  await box.fill(name.slice(0, 7))
  const page = "page" in scope ? scope.page() : scope
  await page.getByRole("listbox", { name: "Province" }).getByRole("option", { name, exact: true }).click()
}

// Logs in once per run and reuses the session cookies: the app allows only
// 5 login attempts per IP per 15 minutes, successful ones included.
let adminCookies: Awaited<ReturnType<ReturnType<Page["context"]>["cookies"]>> | null = null
async function adminLogin(page: Page) {
  if (adminCookies) {
    await page.context().addCookies(adminCookies)
    return
  }
  await page.goto(`${BASE}/admin/login`)
  await page.locator('input[type="email"]').first().fill(process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph")
  await page.locator('input[type="password"]').first().fill(process.env.E2E_ADMIN_PASSWORD ?? "Admin123!")
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 60_000 })
  adminCookies = await page.context().cookies()
}

// Plan My Itinerary → Ready-Made Itinerary (#162; was the Automated builder)
async function openAutomated(page: Page) {
  await openPlanner(page, "Ready-Made Itinerary")
}

/** Sidebar dropdowns start collapsed (#268): open a group by clicking its parent. */
async function openGroup(nav: ReturnType<Page["locator"]>, name: string) {
  const esc = name.replace(/[.*+?^${}()|[\]\\&]/g, "\\$&")
  const button = nav.getByRole("button", { name: new RegExp(`^(Expand |Collapse )?${esc}`) }).first()
  if ((await button.getAttribute("aria-expanded")) !== "true") await button.click()
  await expect(button).toHaveAttribute("aria-expanded", "true")
}

test.describe.configure({ mode: "serial", timeout: 180_000 })

// #407: Day 1 of a trip starting today begins at the current time. Every test plans as if it were early
// morning in the Philippines (the dev server reads this cookie), so results don't depend on the hour it runs.
test.beforeEach(async ({ context }) => {
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date())
  await context.addCookies([{ name: "e2e-now", value: new Date(`${today}T06:00:00+08:00`).toISOString(), url: BASE }])
})

// React 19 streams Suspense content into hidden <div hidden id="S:…"> nodes and
// reveals them in a batch shortly after load, so for a moment a page's text can
// exist twice (one copy hidden). Wait for those reveals after every navigation.
test.beforeEach(({ page }) => {
  const goto = page.goto.bind(page)
  page.goto = async (...args: Parameters<Page["goto"]>) => {
    const res = await goto(...args)
    await page.waitForFunction(() => !document.querySelector('div[hidden][id^="S:"]'), null, { timeout: 15_000 }).catch(() => {})
    return res
  }
})

test("#189/#220 permanently deleting a destination with visitor records, reviews and saved itineraries: shows what's removed and kept, type the name, all in one go", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture189.ts create (then tests/e2e/support/check189.ts)")
  await adminLogin(page)
  await page.goto(`${BASE}/admin/destinations?search=${encodeURIComponent("Deletion Test Spot")}`)
  const row = page.getByRole("row", { name: /Deletion Test Spot \(E2E delete me\)/ })
  await expect(row).toBeVisible({ timeout: 60_000 })
  await row.getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Delete" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: /Permanently delete .Deletion Test Spot/ })).toBeVisible()
  // What will be removed and kept, from the real related records
  const removed = dialog.getByRole("region", { name: "Will be removed" })
  await expect(removed).toContainText("2 reviews", { timeout: 60_000 })
  await expect(removed).toContainText("1 stop in 1 saved itinerary")
  const kept = dialog.getByRole("region", { name: "Will be kept" })
  await expect(kept).toContainText("3 visitor records (12 visitors)")
  await expect(dialog.getByRole("button", { name: /Archive it instead/ })).toBeVisible()
  // Explicit confirmation: the button waits for the exact name
  const go = dialog.getByRole("button", { name: "Permanently Delete" })
  await expect(go).toBeDisabled()
  await dialog.getByLabel("Type the tourist spot's name to confirm").fill("Deletion Test")
  await expect(go).toBeDisabled()
  await dialog.getByLabel("Type the tourist spot's name to confirm").fill("Deletion Test Spot (E2E delete me)")
  await expect(go).toBeEnabled()
  await shot(page, "220-a-delete-impact")
  await go.click()
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 60_000 })
  await expect(page.locator("tbody tr", { hasText: "Deletion Test Spot" })).toHaveCount(0, { timeout: 30_000 })
  await shot(page, "220-b-deleted")
  // The kept visitor records still show which place they were for
  await page.goto(`${BASE}/admin/visitors?search=${encodeURIComponent("E2E #220 visitor")}`)
  await expect(page.getByRole("cell", { name: "Deletion Test Spot (E2E delete me) (deleted)" }).first()).toBeVisible({ timeout: 60_000 })
  await shot(page, "220-c-visitor-records-kept")
})

test("#187 mobile navigation: one close (X) button", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ["/", "/itinerary"]) {
    await page.goto(`${BASE}${path}`)
    await page.getByRole("button", { name: "Open navigation menu" }).click({ timeout: 60_000 })
    const menu = page.getByRole("dialog")
    await expect(menu.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible()
    await expect(menu.getByRole("button", { name: /close/i })).toHaveCount(1)
    await page.waitForTimeout(500) // the slide-in (the home page has looping animations)
    if (path === "/") await shot(page, "187-a-one-close-button")
    await menu.getByRole("button", { name: "Close navigation menu" }).click()
    await expect(page.getByRole("dialog")).toHaveCount(0)
  }
})

// #190's category-based Things to Do pages were replaced by #246 (managers' own activities with Admin approval; see #246)

test("#191 staff login panel: glass card, portal heading, Welcome back, Remember Me, Forgot password, Need help", async ({ page }) => {
  await page.goto(`${BASE}/admin/login`)
  const panel = page.getByRole("region", { name: "Staff sign in" })
  await expect(panel.getByText("Tourism Officer & Establishment Manager Portal")).toBeVisible({ timeout: 60_000 })
  await expect(panel.getByRole("heading", { level: 1, name: "Welcome back" })).toBeVisible()
  await expect(panel).toContainText("Sign in to your account to manage tourism information, establishments, and visitor services.")
  await expect(panel.getByPlaceholder("Enter your email address")).toBeVisible()
  await expect(panel.getByPlaceholder("Enter your password")).toBeVisible()
  await expect(panel.getByRole("button", { name: "Show password" })).toBeVisible()
  await expect(panel.getByRole("checkbox", { name: "Remember Me" })).not.toBeChecked()
  await expect(panel.getByRole("link", { name: "Forgot password?" })).toHaveAttribute("href", "/admin/forgot-password")
  await expect(panel.getByRole("button", { name: "Sign in" })).toBeVisible()
  await expect(panel).toContainText("Need help? Contact the Naawan Tourism Office.")
  await expect(panel).toHaveClass(/backdrop-blur/) // glass
  await expect(page.getByRole("img", { name: "Naawan is Home" })).toBeVisible() // kept
  await imagesLoaded(page)
  await shot(page, "191-a-login-panel")

  // Remember Me keeps the email on this device
  await panel.getByPlaceholder("Enter your email address").fill(process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph")
  await panel.getByPlaceholder("Enter your password").fill(process.env.E2E_ADMIN_PASSWORD ?? "Admin123!")
  await panel.getByRole("checkbox", { name: "Remember Me" }).check()
  await panel.getByRole("button", { name: "Sign in" }).click()
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 90_000 })
  await page.context().clearCookies()
  await page.goto(`${BASE}/admin/login`)
  await expect(page.getByPlaceholder("Enter your email address")).toHaveValue(process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph", { timeout: 60_000 })
  await expect(page.getByRole("checkbox", { name: "Remember Me" })).toBeChecked()

  // Mobile: the panel stacks under the branding
  await page.setViewportSize({ width: 390, height: 844 })
  await page.reload()
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible({ timeout: 60_000 })
  await imagesLoaded(page)
  await shot(page, "191-b-login-mobile", true)
})

test("#191 Forgot password: emailed 6-digit code, wrong code refused, new password signs in", async ({ page }) => {
  const devLog = process.env.DEV_LOG
  test.skip(!process.env.E2E_FIXTURES || !devLog, "needs tests/e2e/support/fixture24.ts create, DEV_LOG and a dev server started with SMTP_HOST= (no real email)")
  const { readFileSync } = await import("fs")
  const email = "e2e.stay.manager@lakbaynaawan.test"
  await page.goto(`${BASE}/admin/login`)
  await page.getByRole("link", { name: "Forgot password?" }).click()
  await expect(page).toHaveURL(/\/admin\/forgot-password$/, { timeout: 60_000 })
  const panel = page.getByRole("region", { name: "Reset your password" })
  await expect(panel.getByRole("heading", { name: "Forgot password?" })).toBeVisible()

  // An unknown email gets the same answer (no account guessing)
  await panel.getByLabel("Email address").fill("nobody.e2e@lakbaynaawan.test")
  await panel.getByRole("button", { name: "Send Reset Code" }).click()
  await expect(panel.getByRole("status")).toContainText("Check your email", { timeout: 60_000 })
  await panel.getByRole("button", { name: /Send a new code/ }).click()

  const before = readFileSync(devLog!, "utf8").length
  await panel.getByLabel("Email address").fill(email)
  await panel.getByRole("button", { name: "Send Reset Code" }).click()
  await expect(panel.getByRole("status")).toContainText("Check your email", { timeout: 60_000 })
  await shot(page, "191-c-forgot-password-code")
  let code = ""
  await expect.poll(() => (code = readFileSync(devLog!, "utf8").slice(before).match(new RegExp(`code for ${email}: (\\d{6})`))?.[1] ?? ""), { timeout: 30_000 }).not.toBe("")

  await panel.getByLabel("6-digit code").fill(code === "000000" ? "111111" : "000000")
  await panel.getByLabel("New password", { exact: true }).fill("E2eReset2026")
  await panel.getByLabel("Confirm new password").fill("E2eReset2026")
  await panel.getByRole("button", { name: "Reset Password" }).click()
  await expect(panel.getByRole("alert")).toContainText("incorrect or has expired", { timeout: 60_000 })
  await panel.getByLabel("6-digit code").fill(code)
  await panel.getByRole("button", { name: "Reset Password" }).click()
  await page.waitForURL(/\/admin\/login\?reset=1/, { timeout: 60_000 })
  await expect(page.getByRole("status")).toContainText("Your password was changed")

  await page.getByPlaceholder("Enter your email address").fill(email)
  await page.getByPlaceholder("Enter your password").fill("E2eReset2026")
  await page.getByRole("button", { name: "Sign in" }).click()
  await page.waitForURL(/\/manager/, { timeout: 90_000 })
})

test("#206 Sign in stays disabled until the dashboard opens", async ({ page }) => {
  // Slow the dashboard down so the gap between "signed in" and "page opened" is visible
  await page.route(/\/admin(\?.*)?$/, async (route) => { await new Promise((r) => setTimeout(r, 3000)); await route.continue() })
  await page.goto(`${BASE}/admin/login`)
  await page.getByPlaceholder("Enter your email address").fill(process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph")
  await page.getByPlaceholder("Enter your password").fill(process.env.E2E_ADMIN_PASSWORD ?? "Admin123!")
  const button = page.locator('button[type="submit"]')
  await button.click()
  const states: boolean[] = []
  while (/\/admin\/login/.test(page.url())) {
    states.push(await button.isEnabled().catch(() => false))
    await page.waitForTimeout(100)
    if (states.length > 600) break
  }
  expect(states.length).toBeGreaterThan(5) // it was watched while signing in
  expect(states.filter(Boolean)).toEqual([]) // never clickable again before the dashboard
  await expect(page).toHaveURL(/\/admin(?!\/login)/, { timeout: 90_000 })
})

test("#213 Ready-Made Itineraries use only the destinations assigned in Admin → Itinerary Themes", async ({ page, browser }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin/ai-themes`)
  await expect(page.getByRole("heading", { name: "Itinerary Themes" }).first()).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText("AI Itinerary Themes")).toHaveCount(0)
  await expect(page.locator("aside nav").getByRole("link", { name: "Itinerary Themes" })).toBeVisible()
  await shot(page, "213-a-itinerary-themes")
  // The published destinations assigned to each theme
  const assigned: Record<string, string[]> = {}
  for (const theme of ["Mountain Adventure", "Complete Tourism Circuit"]) {
    const row = page.getByRole("row").filter({ has: page.getByRole("cell", { name: theme, exact: true }) })
    assigned[theme] = (await row.getByRole("link").allInnerTexts()).filter((t) => !/not used/.test(t)).map((t) => t.trim())
  }
  // As a tourist: each ready-made plan only has those destinations
  const ctx = await browser.newContext()
  const tourist = await ctx.newPage()
  for (const [theme, names] of Object.entries(assigned)) {
    await tourist.goto(`${BASE}/itinerary`)
    await tourist.getByRole("button", { name: /Plan My Itinerary/ }).click({ timeout: 60_000 })
    await tourist.getByRole("dialog").getByRole("article", { name: "Ready-Made Itinerary" }).getByRole("button", { name: /Continue/ }).click()
    const card = tourist.getByRole("dialog").getByRole("button", { name: new RegExp(`${theme} — select theme`) })
    await expect(card).toContainText(`${names.length} destination`, { timeout: 60_000 }) // the count matches the published assignments
    if (!names.length) { await expect(card).toBeDisabled(); continue }
    await card.click()
    await generateReady(tourist) // the trip details step (#243), then Route Order Preference (#265)
    await expect(tourist.getByRole("region", { name: "Itinerary header" })).toBeVisible({ timeout: 90_000 })
    const stops = await tourist.locator('[aria-label^="More options for "]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!.replace("More options for ", "")))
    expect(stops.length).toBeGreaterThan(0)
    for (const s of stops) expect(names, `${s} is not assigned to ${theme}`).toContain(s)
    if (theme === "Mountain Adventure") await shot(tourist, "213-b-mountain-adventure-only-assigned")
  }
  await ctx.close()
})

test("#215 Step 3 transport options come from the active Transportation Fare Routes (Bajaj yes, Van no)", async ({ page }) => {
  // The ride types the Admin has active fare routes for
  await adminLogin(page)
  await page.goto(`${BASE}/admin/transport-routes`)
  const table = page.getByRole("table").first()
  await expect(table).toBeVisible({ timeout: 60_000 })
  const text = await table.innerText()
  const registered = ["Habal-habal", "Bajaj", "Motorcycle", "Jeepney", "Van"].filter((t) => new RegExp(`\\b${t}\\b`).test(text)) // #379: no Tricycle
  expect(registered).toContain("Bajaj")
  expect(registered).not.toContain("Van")

  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["BEAT Naawan Resort", "Berteri Resort"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  const types = dlg.getByRole("group", { name: "Type of local transportation" })
  // The first page of routes may not show every ride type, so check against the registered set (#380 pages the list)
  const shown = (await types.getByRole("button").allInnerTexts()).map((t) => t.trim())
  expect(shown[0]).toBe("Any")
  expect(shown).toContain("Bajaj")
  for (const t of shown.slice(1)) expect(["Habal-habal", "Bajaj", "Motorcycle", "Jeepney"]).toContain(t)
  await expect(types.getByRole("button", { name: "Tricycle" })).toHaveCount(0) // #379
  await expect(types.getByRole("button", { name: "Van" })).toHaveCount(0)
  await shot(page, "215-a-transport-from-fare-routes")
  // Own Vehicle and Walking stay separate modes
  await expect(dlg.getByRole("button", { name: /Own Vehicle/ })).toBeVisible()
  await expect(dlg.getByRole("button", { name: /Walking/ })).toBeVisible()
  await types.getByRole("button", { name: "Bajaj" }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  await expect(page.getByText(/\bVan\b/)).toHaveCount(0)
})

test("#212 Ready-Made theme cards use neutral pictures of each theme, all the same size", async ({ page }) => {
  await openAutomated(page)
  const dlg = page.getByRole("dialog")
  const files: Record<string, string> = {
    "Complete Tourism Circuit": "complete-tourism-circuit", "Mountain Adventure": "mountain-adventure",
    "Relaxation & Wellness": "relaxation-wellness", "Nature & Waterfalls": "nature-waterfalls",
  }
  const boxes: { width: number; height: number }[] = []
  for (const [theme, file] of Object.entries(files)) {
    const card = dlg.getByRole("button", { name: new RegExp(`${theme} — select theme`) })
    const img = card.locator("img")
    await expect(img).toHaveAttribute("src", new RegExp(`themes%2F${file}\\.jpg|/themes/${file}\\.jpg`), { timeout: 60_000 })
    await expect(card).toContainText(theme) // the title stays readable over the picture
    boxes.push(await img.evaluate((e) => ({ width: (e as HTMLElement).offsetWidth, height: (e as HTMLElement).offsetHeight }))) // layout size, not the hover zoom
  }
  for (const b of boxes) { expect(Math.round(b.width)).toBe(Math.round(boxes[0].width)); expect(Math.round(b.height)).toBe(Math.round(boxes[0].height)) }
  await imagesLoaded(page)
  await page.waitForTimeout(400)
  await shot(page, "212-a-theme-cards")
})

test("#217 Plan My Itinerary modal: approved header, two even cards with icon, description, two benefits and Continue", async ({ page }) => {
  await page.goto(`${BASE}/itinerary`)
  await page.getByRole("button", { name: /Plan My Itinerary/ }).click({ timeout: 60_000 })
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("heading", { name: "Plan My Itinerary" })).toBeVisible()
  await expect(dlg).toContainText("How would you like to plan your Naawan trip?")
  await expect(dlg.getByRole("button", { name: "Close" })).toBeVisible()
  const cards = { "Ready-Made Itinerary": ["Choose your travel theme", "Set your trip details"], "Choose My Tourist Spots": ["Two quick preference panels", "Nearby First or Farthest First"], "Explore Other Itineraries": ["View shared travel plans", "Use or modify an itinerary"] }
  const sizes: number[] = []
  for (const [title, points] of Object.entries(cards)) {
    const card = dlg.getByRole("article", { name: title })
    await expect(card.getByRole("heading", { name: title })).toBeVisible()
    for (const p of points) await expect(card.getByRole("listitem").filter({ hasText: p })).toBeVisible()
    await expect(card.getByRole("button", { name: /Continue/ })).toBeVisible()
    sizes.push(await card.evaluate((e) => (e as HTMLElement).offsetWidth)) // layout width, not the opening zoom
  }
  expect(Math.abs(sizes[0] - sizes[1])).toBeLessThan(2) // even cards
  expect(Math.abs(sizes[1] - sizes[2])).toBeLessThan(2)
  await page.waitForTimeout(400)
  await shot(page, "217-a-plan-my-itinerary")
  // Each Continue opens its own flow; Close returns to the page without doing anything
  await dlg.getByRole("article", { name: "Ready-Made Itinerary" }).getByRole("button", { name: /Continue/ }).click()
  await expect(dlg.getByRole("heading", { name: "Ready-Made Itinerary" })).toBeVisible()
  await dlg.getByRole("button", { name: "Back" }).click()
  await dlg.getByRole("article", { name: "Choose My Tourist Spots" }).getByRole("button", { name: /Continue/ }).click()
  await expect(dlg.getByRole("textbox", { name: "Search tourist spots" })).toBeVisible({ timeout: 60_000 })
  await dlg.getByRole("button", { name: "Close" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Plan My Itinerary/ })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole("button", { name: /Plan My Itinerary/ }).click()
  await page.waitForTimeout(400)
  await shot(page, "217-b-mobile")
})

test("#218 Choose My Tourist Spots uses the same steps as Personalize This Trip, without a theme, starting empty, all spots", async ({ page }) => {
  test.skip(true, "superseded by #317: Trip Details → Tourist Spots for each day → Schedule & Visit Time → Preferences (covered by the #317 test)")
  await openPlanner(page, "Choose My Tourist Spots")
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("heading", { name: "Choose My Tourist Spots" }).last()).toBeVisible({ timeout: 60_000 })
  await expect(dlg.getByText("Selected Theme")).toHaveCount(0)
  await expect(dlg.getByRole("status").filter({ hasText: /Selected/ })).toHaveText(/^0 Spots Selected/)
  const available = dlg.getByRole("region", { name: "Available spots" })
  await expect(available.getByRole("heading", { name: "Available Tourist Spots" })).toBeVisible()
  expect(await available.getByRole("button", { pressed: false }).count()).toBeGreaterThan(5) // every published spot, no theme filter
  await expect(dlg.getByRole("switch", { name: "Optimize My Route" })).toHaveCount(0) // always on in the background (#243)
  await imagesLoaded(page)
  await shot(page, "218-a-step1-same-design")
  await pickSpots(page, ["BEAT Naawan Resort", "Bolyok Spring"])
  // Same Step 2 and Step 3
  await expect(dlg.getByRole("region", { name: "Trip Details" })).toBeVisible()
  await expect(dlg.getByRole("region", { name: "Schedule & Visit Time" })).toBeVisible()
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  for (const r of ["Route Order Preference", "Preferred Transportation", "Include Nearby Meal Recommendations", "More Preferences"]) await expect(dlg.getByRole("region", { name: r })).toBeVisible()
  await shot(page, "218-b-step3-same-design")
  // Finalize asks first; Cancel keeps everything
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  const confirm = page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" })
  await confirm.getByRole("button", { name: "Cancel" }).click()
  await expect(confirm).toHaveCount(0)
  await expect(dlg.getByRole("region", { name: "Route Order Preference" })).toBeVisible()
  await dlg.getByRole("button", { name: /Back: Trip Details/ }).click()
  await dlg.getByRole("button", { name: /Back: Tourist Spots/ }).click()
  await expect(dlg.getByRole("status").filter({ hasText: /Selected/ })).toHaveText(/^2 Spots Selected/)
})

test("#214 final itinerary design: hero with two actions, icon stats, destination cards with How to Get There inside, dining and stay cards, Day Route sidebar", async ({ page }) => {
  await openAutomated(page)
  await page.getByRole("dialog").getByRole("button", { name: /Nature & Waterfalls — select theme/ }).click({ timeout: 60_000 })
  await generateReady(page)
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero).toContainText("Ready-Made Itinerary", { timeout: 90_000 })
  await expect(hero).toContainText("Nature & Waterfalls")
  await expect(hero).toContainText("A prepared 1-day plan from Naawan Bus Terminal.")
  for (const b of ["Personalize This Trip", "Finalize Itinerary"]) await expect(hero.getByRole("button", { name: b })).toBeVisible()
  await expect(hero.getByRole("button", { name: /Save/ })).toHaveCount(0) // Save Itinerary comes after Finalize (#241)
  await expect(hero.getByRole("button", { name: /Back to Itinerary/ })).toBeVisible()
  // Removed from the main view: editing moved to Personalize This Trip, the Travel Guide panel, notes, duplicates
  for (const gone of ["Use This Itinerary", "Change Spots", "Optimize My Route", "Change Destination", "Customize My Trip"]) await expect(page.getByRole("button", { name: gone })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Add Destination to Day/ })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /^Edit time for/ })).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Naawan Travel Guide" })).toHaveCount(0)
  await expect(page.getByText(/Itinerary Notes \(/)).toHaveCount(0)
  await expect(page.getByText("Transportation Details")).toHaveCount(0)
  // Icon stats
  const stats = page.locator('dl[aria-label="Trip stats"]')
  for (const l of ["Duration", "Destinations", "Total Distance", "Estimated Cost"]) await expect(stats.getByText(l, { exact: true })).toBeVisible()
  // Destination card: fee and How to Get There inside it
  // (ready-made plans open with meals since #408: the first destination comes after Breakfast)
  const firstStop = page.getByRole("main").locator('article:not([aria-label^="Breakfast:"]):not([aria-label^="Lunch:"]):not([aria-label^="Dinner:"])').first()
  await expect(firstStop).toContainText("Entrance Fee")
  await firstStop.getByText("How to Get There").click()
  const how = firstStop.getByRole("region", { name: /^How to get to / })
  await expect(how.getByLabel("Travel to this stop")).toBeVisible()
  await expect(how.getByRole("link", { name: /View Route on Google Maps/ })).toBeVisible()
  // Single day: no day summary. Sidebar: Trip Cost, Day 1 Route with View Map, Important Notes
  await expect(page.getByRole("region", { name: "Day 1 Summary" })).toHaveCount(0)
  const route = page.getByRole("region", { name: "Day 1 Route" })
  await expect(route.getByRole("button", { name: "View Map" })).toBeVisible()
  await expect(page.getByText("Important Notes")).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "214-a-ready-made-itinerary", true)

  // A 2-day plan with meals and a stay: dining (orange, not in the total), accommodation (purple), day summaries
  // (the days are set in the Ready-Made trip details now, #243; Personalize adds the meals)
  await hero.getByRole("button", { name: /Back to Itinerary/ }).click()
  await openAutomated(page)
  pendingDays.set(page, 2)
  await fillRestAndGenerate(page, /Nature & Waterfalls/)
  const main = page.getByRole("main")
  const meal = main.getByRole("article", { name: /^(Breakfast|Lunch|Dinner): / }).first()
  await expect(meal).toContainText(/not included in the trip total/i) // #376 wording
  await expect(meal.getByRole("button", { name: /Change Dining/ })).toBeVisible()
  const stay = main.getByRole("article", { name: /^Check-in: / }).first()
  await expect(stay).toContainText("/night")
  await expect(stay.getByRole("button", { name: /Change Accommodation/ })).toBeVisible()
  await expect(page.getByRole("region", { name: "Day 1 Summary" })).toBeVisible()
  await expect(page.locator('dl[aria-label="Cost categories"]')).toContainText("Accommodation")
  await expect(page.getByLabel("Suggested meals")).toContainText(/Not included in total/i)
  await imagesLoaded(page)
  await shot(page, "214-b-two-days-dining-stay", true)
})

test("#162 unified planner: one Plan My Itinerary button, Ready-Made themes, Choose My Tourist Spots with two short panels", async ({ page }) => {
  test.skip(true, "superseded by #317: Trip Details → Tourist Spots for each day → Schedule & Visit Time → Preferences (covered by the #317 test)")
  // Landing: the sunset background with one button — no Automated / Create Your Own cards
  await page.goto(`${BASE}/itinerary`)
  const plan = page.getByRole("button", { name: /Plan My Itinerary/ })
  await expect(plan).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('img[src*="itinerary-sunset"]')).toHaveCount(1)
  for (const old of ["Automated Itinerary", "Create Your Own Itinerary", "Create My Itinerary"]) await expect(page.getByText(old)).toHaveCount(0)
  await imagesLoaded(page)
  await shot(page, "162-a-landing")

  // The pop-up: two planning methods
  await plan.click()
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("heading", { name: "Plan My Itinerary" })).toBeVisible()
  await expect(dlg.getByRole("article", { name: "Ready-Made Itinerary" }).getByRole("button", { name: /Continue/ })).toBeVisible()
  await expect(dlg.getByRole("article", { name: "Choose My Tourist Spots" }).getByRole("button", { name: /Continue/ })).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "162-b-planner-methods")

  // Ready-Made: theme cards with photos → the complete prepared plan at once, no questions
  await dlg.getByRole("article", { name: "Ready-Made Itinerary" }).getByRole("button", { name: /Continue/ }).click()
  const circuit = dlg.getByRole("button", { name: /Complete Tourism Circuit — select theme/ })
  await expect(circuit).toBeVisible({ timeout: 60_000 })
  await expect(circuit.locator("img")).toHaveCount(1)
  await imagesLoaded(page)
  await shot(page, "162-c-ready-made-themes")
  await circuit.click()
  await generateReady(page)
  const ready = page.getByRole("region", { name: "Itinerary header" })
  await expect(ready.getByRole("heading", { name: "Complete Tourism Circuit" })).toBeVisible({ timeout: 90_000 })
  await expect(ready).toContainText("Ready-Made Itinerary")
  await expect(ready).toContainText("1-day plan from Naawan Bus Terminal")
  await openRides(page)
  await expect(page.getByLabel("Travel to this stop").first()).toBeVisible()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await imagesLoaded(page)
  await shot(page, "162-d-ready-made-itinerary")

  // Personalize This Trip: the steps, prefilled from the prepared plan (#216)
  await ready.getByRole("button", { name: "Personalize This Trip" }).click()
  await expect(dlg.getByRole("heading", { name: "Personalize This Trip" })).toBeVisible()
  await expect(dlg.getByRole("status").filter({ hasText: /Spots? Selected/ })).not.toHaveText(/^0 /)
  // Two steps now: the trip details given before generating are kept (#243)
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await expect(dlg.getByLabel("Number of Days")).toHaveCount(0)
  await expect(dlg).toContainText("1 Day")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)

  // Back to Itinerary → the Itinerary page → Plan My Itinerary → Choose My Tourist Spots: search, category filter, select, remove
  await ready.getByRole("button", { name: /Back to Itinerary/ }).click()
  await page.getByRole("button", { name: /Plan My Itinerary/ }).click({ timeout: 60_000 })
  await dlg.getByRole("article", { name: "Choose My Tourist Spots" }).getByRole("button", { name: /Continue/ }).click()
  const search = dlg.getByRole("textbox", { name: "Search tourist spots" })
  await expect(search).toBeVisible({ timeout: 60_000 })
  await expect(dlg.getByRole("button", { name: /Next: Trip Details/ })).toBeDisabled()
  const cats = dlg.getByRole("navigation", { name: "Categories" })
  await expect(cats.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true")
  for (const spot of ["Elson's Peak", "BEAT Naawan Resort", "Bolyok Spring", "Berteri Resort"]) {
    await search.fill(spot)
    await dlg.getByRole("button", { name: spot, exact: true }).click()
  }
  await search.fill("")
  await dlg.getByRole("button", { name: "Remove Berteri Resort" }).click()
  await expect(dlg.getByRole("button", { name: "Berteri Resort", exact: true })).toHaveAttribute("aria-pressed", "false")
  const chosen = dlg.getByRole("region", { name: "Selected destinations" })
  await expect(chosen).toContainText("Elson's Peak")
  await expect(chosen).not.toContainText("Berteri Resort")
  await imagesLoaded(page)
  await shot(page, "162-e-choose-spots")
  await dlg.getByRole("button", { name: /Next: Trip Details/ }).click()

  // Step 2: days, overnight (only for 2+ days), travelers, start, schedule
  await dlg.getByLabel("Number of Days").selectOption("2")
  await dlg.getByRole("button", { name: "Stay overnight: Yes" }).click()
  await dlg.getByRole("button", { name: "More Adults" }).click()
  await dlg.getByRole("button", { name: "More Children" }).click()
  await expect(dlg.getByLabel("Adults count")).toHaveText("2")
  const toPrefs = dlg.getByRole("button", { name: /Next: Preferences/ })
  await expect(toPrefs).toBeEnabled({ timeout: 90_000 })
  await shot(page, "162-f-panel-1-trip")
  await toPrefs.click()

  // Step 3: priority cards, transport, meals toggle, collapsed More Preferences
  await expect(dlg.getByRole("region", { name: "Route Order Preference" })).toBeVisible()
  await expect(dlg.getByRole("button", { name: /More Preferences/ })).toHaveAttribute("aria-expanded", "false")
  await dlg.getByRole("radio", { name: "Farthest First", exact: true }).click() // #265 (was Save Time)
  await dlg.getByRole("group", { name: "Type of local transportation" }).getByRole("button", { name: "Tricycle" }).click()
  await dlg.getByRole("switch", { name: /Include Nearby Meal Recommendations/ }).click()
  await shot(page, "162-g-panel-2-preferences")
  // Back keeps the answers
  await dlg.getByRole("button", { name: /Back: Trip Details/ }).click()
  await expect(dlg.getByLabel("Number of Days")).toHaveValue("2")
  await expect(dlg.getByRole("button", { name: "Stay overnight: Yes" })).toHaveAttribute("aria-pressed", "true")
  await expect(dlg.getByLabel("Children count")).toHaveText("1")
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await expect(dlg.getByRole("radio", { name: "Farthest First", exact: true })).toHaveAttribute("aria-checked", "true")
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()

  // The same results page: every chosen spot, in the order the system worked out
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  const stats = page.locator('dl[aria-label="Trip stats"]')
  await expect(page.getByRole("region", { name: "Itinerary header" })).toContainText("My Chosen Tourist Spots")
  await expect(stats).toContainText("2 Days")
  await expect(stats).toContainText("3 Places")
  await expect(stats).toContainText("Farthest First") // Route Order in the overview (#265)
  await imagesLoaded(page)
  await shot(page, "162-h-spots-itinerary", true)

  // Mobile: the pop-up stays usable
  await page.setViewportSize({ width: 390, height: 844 })
  await page.context().clearCookies()
  await page.getByRole("button", { name: /Back to Itinerary/ }).click()
  await page.getByRole("button", { name: /Plan My Itinerary/ }).click({ timeout: 60_000 })
  await expect(dlg.getByRole("article", { name: "Ready-Made Itinerary" }).getByRole("button", { name: /Continue/ })).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "162-i-mobile")
})

test("#93 Naawan-only planning: no outside-city travel guide, Naawan starting points", async ({ page }) => {
  await openPlanner(page, "Choose My Tourist Spots") // #317: Trip Details comes first
  const dlg = page.getByRole("dialog")
  const start = dlg.getByLabel("Starting Point")
  await expect(start).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText(/Coming from Outside Naawan|Major City/)).toHaveCount(0)
  await expect(start.locator("option")).toHaveText(["Naawan Bus Terminal", "Naawan Municipal Hall", "Another Location Within Naawan…", "Use My Current Location"])
  await expect(start).toHaveValue("bus-terminal") // the default
  await dlg.getByRole("region", { name: "Trip Details" }).screenshot({ path: `${OUT}/93-a-naawan-starting-point.png` })
  // The old outside-city guide pages are gone
  await page.goto(`${BASE}/travel-guide?city=Manila`)
  await expect(page).toHaveURL(/\/itinerary$/, { timeout: 60_000 })
})

test("#2 + #93 timeline, draft/finalize, Naawan Travel Guide with per-day routes", async ({ page }) => {
  await openAutomated(page)
  await pickDateAndDays(page, 2)
  await fillRestAndGenerate(page)

  await expect(page.getByText(/Travel Guide — From/)).toHaveCount(0) // no outside-city guide
  // Draft: no Save/Download until finalized
  await expect(page.getByRole("button", { name: /^Download$/ })).toHaveCount(0)
  await shot(page, "02-a-draft-full", true)
  // #93 → #214: a Day Route card per day in the sidebar, each with View Map and its own Google Maps route
  const route1 = page.getByRole("region", { name: "Day 1 Route" })
  await expect(route1.getByRole("button", { name: "View Map" })).toBeVisible()
  const day1 = route1.getByRole("link", { name: /Open Day 1 in Google Maps/ })
  await expect(day1).toHaveAttribute("href", /google\.com\/maps\/dir/)
  const day2 = page.getByRole("region", { name: "Day 2 Route" }).getByRole("link", { name: /Open Day 2 in Google Maps/ })
  if (await day2.count()) expect(await day1.getAttribute("href")).not.toBe(await day2.getAttribute("href"))
  await route1.scrollIntoViewIfNeeded()
  await shot(page, "93-b-naawan-travel-guide")

  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByText("Finalized").first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Save As" })).toBeVisible() // PDF / PNG (v4 §5)
  await page.getByText("Finalized").first().scrollIntoViewIfNeeded()
  await page.mouse.wheel(0, -200)
  await shot(page, "02-b-finalized")
  const checkin = page.getByText("Check-in", { exact: true })
  if (await checkin.count()) {
    await checkin.first().scrollIntoViewIfNeeded()
    await shot(page, "02-c-day1-dinner-checkin")
    // Day 2 opens with the check-out from night 1.
    await page.getByRole("button", { name: /^Day 2/ }).first().click()
    const checkout = page.getByText("Check-out", { exact: true }).first()
    await expect(checkout).toBeVisible()
    await checkout.scrollIntoViewIfNeeded()
    await shot(page, "02-d-day2-checkout")
  }
  test.info().annotations.push({ type: "checkin-rows", description: String(await checkin.count()) })

  await page.getByRole("button", { name: /Back to Edit/ }).first().click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible()
})

test("#42 draft itinerary: theme day titles, Change Dining and the ⋮ menu in the timeline, confirm finalize", async ({ page }) => {
  await openAutomated(page)
  await pickDateAndDays(page, 2)
  await fillRestAndGenerate(page, /Nature & Waterfalls/i)

  // One theme for the whole trip, shown in the header and as the day title; no Change Theme (v4 §4)
  await expect(page.getByRole("region", { name: "Itinerary header" })).toContainText("Nature & Waterfalls")
  await expect(page.getByRole("button", { name: "Change Theme" })).toHaveCount(0)
  await expect(page.getByText(/Day \d – /)).toHaveCount(0)
  const day1 = page.locator("div.rounded-2xl.border-stone-200").filter({ hasText: "Nature & Waterfalls Exploration" }).first() // #376: neutral day card
  await expect(day1.getByText("Nature & Waterfalls Exploration")).toBeVisible()
  await expect(day1.getByRole("button", { name: "Change Dining" }).first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Move earlier" })).toHaveCount(0) // arrows live in the ⋮ menu
  // Editing destinations and times happens in Personalize This Trip (#214)
  await expect(page.getByRole("button", { name: "Change Destination" })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /^Edit time for / })).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Itinerary header" }).getByRole("button", { name: "Personalize This Trip" })).toBeVisible()
  await expect(page.getByRole("list", { name: "Itinerary steps" })).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Trip Summary" })).toHaveCount(0)
  await shot(page, "42-a-draft-top")
  await day1.scrollIntoViewIfNeeded()
  await shot(page, "42-b-day1-controls")

  // Finalize asks first
  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  const confirm = page.getByRole("dialog")
  await expect(confirm.getByText("Finalize your itinerary?")).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "42-g-finalize-confirm")
  await confirm.getByRole("button", { name: "Keep Editing" }).click()
  await expect(page.getByText("Finalized")).toHaveCount(0)
  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByText("Finalized").first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Change Dining" })).toHaveCount(0)
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await shot(page, "42-h-finalized")

  // Back to Edit returns to the draft — still no Change Theme (v4 §4)
  await page.getByRole("button", { name: /Back to Edit/ }).first().click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ })).toHaveCount(1)
  await expect(page.getByRole("button", { name: "Change Theme" })).toHaveCount(0)
})

test("#121/#122 draft itinerary: compact, timeline-first, fewer icons; final saves as PDF or PNG only", async ({ page }) => {
  await openAutomated(page)
  await pickDateAndDays(page, 2)
  await fillRestAndGenerate(page)
  // One Finalize; back to the themes; no Save as Draft, Change Theme or step chips
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ })).toHaveCount(1)
  await expect(page.getByRole("button", { name: /Back to Itinerary/ })).toBeVisible()
  for (const gone of ["Save as Draft", "Change Theme"]) await expect(page.getByRole("button", { name: gone })).toHaveCount(0)
  // One compact summary with icons (#214): Duration | Destinations | Total Distance | Estimated Cost
  const stats = page.locator('dl[aria-label="Trip stats"]')
  for (const t of ["Duration", "Destinations", "Total Distance", "Estimated Cost"]) await expect(stats.getByText(t, { exact: true })).toBeVisible()
  await expect(page.getByRole("region", { name: "Trip Summary" })).toHaveCount(0)
  // Travel lines (inside How to Get There, #214): Distance | Travel Time | Registered Fare / Fare Not Available
  await openRides(page)
  await expect(page.getByLabel("Travel to this stop").first()).toContainText(/•\s*[\d.—]+ km\s*•\s*~\d+ min\s*•\s*(₱[\d,.]+ \(Registered Fare\)|Fare Not Registered)/)
  // Activities are collapsible
  const acts = page.locator("details").filter({ hasText: /^Activities \(\d+\)/ }).first()
  if (await acts.count()) {
    await expect(acts).not.toHaveAttribute("open", "")
    await acts.locator("summary").click()
    await expect(acts).toHaveAttribute("open", "")
  }
  // Trip cost: main categories; the details are in View Full Expense Summary only (#375)
  await expect(page.locator('dl[aria-label="Cost categories"]').getByText("Entrance Fees")).toBeVisible()
  await expect(page.getByText("View Full Cost Breakdown")).toHaveCount(0)
  await expect(page.getByRole("button", { name: "View Full Expense Summary" })).toBeVisible()
  await page.getByRole("region", { name: "Itinerary header" }).scrollIntoViewIfNeeded()
  await imagesLoaded(page)
  await shot(page, "121-a-draft-top")
  await shot(page, "121-b-draft-full", true)

  // #122: the final itinerary saves as PDF or PNG only, without controls
  await page.getByRole("button", { name: /Finalize Itinerary/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await page.getByRole("button", { name: "Save As" }).click()
  await expect(page.getByRole("menuitem")).toHaveText(["Save as PDF", "Save as PNG"])
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "122-a-save-as-menu")
  const [png] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PNG" }).click()])
  expect(png.suggestedFilename()).toMatch(/\.png$/)
  await png.saveAs(`${OUT}/122-b-exported.png`)
  await page.getByRole("button", { name: "Save As" }).click()
  const [pdf] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PDF" }).click()])
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/)
})

test("#135 Save as PNG / PDF: dedicated itinerary layout, one image, A4 pages per day", async ({ page }) => {
  const { readFileSync } = await import("fs")
  await openAutomated(page)
  await pickDateAndDays(page, 2)
  await fillRestAndGenerate(page)
  await page.getByRole("button", { name: /Finalize Itinerary/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()

  // PNG: one complete image of the export layout (794 css px wide at 2x), not the 1440px page
  await page.getByRole("button", { name: "Save As" }).click()
  const [png] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PNG" }).click()])
  expect(png.suggestedFilename()).toMatch(/\.png$/)
  await png.saveAs(`${OUT}/135-a-itinerary.png`)
  const head = readFileSync(`${OUT}/135-a-itinerary.png`)
  const [w, h] = [head.readUInt32BE(16), head.readUInt32BE(20)]
  expect(w).toBe(1588)
  expect(h).toBeGreaterThan(1500)
  // The export layout is only mounted while saving
  await expect(page.getByLabel("Itinerary export")).toHaveCount(0)

  // PDF: A4 pages, Day 2 starts a new page
  await page.getByRole("button", { name: "Save As" }).click()
  const [pdf] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PDF" }).click()])
  expect(pdf.suggestedFilename()).toMatch(/\.pdf$/)
  await pdf.saveAs(`${OUT}/135-b-itinerary.pdf`)
  const pages = (readFileSync(`${OUT}/135-b-itinerary.pdf`, "latin1").match(/\/Type \/Page[^s]/g) ?? []).length
  expect(pages).toBeGreaterThanOrEqual(2) // Day 2 starts a new page; the full Travel Guides (#238) may need more
})

test("#134 fares: reverse route, Fare Not Registered between destinations, Routes Needing Fare Information, Set Fare", async ({ page }) => {
  test.skip(true, "superseded by #380: grouped routes, From/To checklists with a preview, and Save Selected Routes for missing fares (covered by the #380 test)")
  test.skip(!process.env.E2E_FARE_FIXTURE, "writes a test fare — run tests/e2e/support/cleanup134.ts before and after")
  // A plan whose legs are: Bus Terminal → Berteri (Bajaj ₱24), Berteri → BEAT (reverse of BEAT → Berteri, ₱15), … → Sandys Beach Resort (none)
  // (#265) Nearby First: Berteri and BEAT before the farther Sandys Beach Resort, whose ride has no fare
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Sandys Beach Resort", "BEAT Naawan Resort", "Berteri Resort"])
  await fillPanels(page, { priority: "Nearby First" })

  await openRides(page)
  const legs = page.getByLabel("Travel to this stop")
  await expect(legs).toHaveCount(3)
  // Registered fares price the first two rides (directly or by a both-ways route); the unpriced ride comes last
  for (const n of [0, 1]) await expect(legs.nth(n)).toHaveText(/^(Bajaj|Tricycle)\s*•\s*[\d.]+ km\s*•\s*~\d+ min\s*•\s*₱\d+\.00 \(Registered Fare\)$/)
  await expect(legs.nth(2)).toHaveText(/^Local transport\s*•\s*[\d.]+ km\s*•\s*~\d+ min\s*•\s*Fare Not Registered$/)
  await expect(page.getByText(/₱0\.00 \(Registered Fare\)/)).toHaveCount(0) // a missing fare is never ₱0
  await legs.nth(0).scrollIntoViewIfNeeded()
  await shot(page, "134-a-fares-between-destinations")
  await legs.nth(2).scrollIntoViewIfNeeded()
  await shot(page, "134-a2-reverse-and-not-registered")

  // Admin: the leg without a fare is listed, Set Fare opens the form filled in
  await adminLogin(page)
  await page.goto(`${BASE}/admin/transport-routes?tab=missing`)
  const tabs = page.getByRole("navigation", { name: "Fare route lists" })
  await expect(tabs.getByRole("link", { name: /Routes Needing Fare Information/ })).toHaveAttribute("aria-current", "page", { timeout: 60_000 })
  const list = page.getByRole("region", { name: "Routes Needing Fare Information" })
  for (const h of ["From Location", "To Location", "Distance", "Estimated Travel Time", "Transport Type", "Status", "Action"]) await expect(list.getByRole("columnheader", { name: h })).toBeVisible()
  const row = list.getByRole("row").filter({ hasText: "Sandys Beach Resort" }).filter({ hasText: /BEAT Naawan Resort|Berteri Resort/ })
  await expect(row).toHaveCount(1)
  await expect(row).toContainText(/[\d.]+ km/)
  await expect(row).toContainText("Not Registered")
  await expect(list.getByRole("row").filter({ hasText: "Berteri Resort" }).filter({ hasText: "BEAT Naawan Resort" })).toHaveCount(0) // priced by the reverse route
  await shot(page, "134-b-routes-needing-fare")

  await row.getByRole("link", { name: "Set Fare" }).click()
  await expect(page).toHaveURL(/\/admin\/transport-routes\/new\?from=.+&to=.+/, { timeout: 60_000 })
  const comboboxes = page.getByRole("combobox")
  await expect(comboboxes.nth(0)).toHaveText(/BEAT Naawan Resort|Berteri Resort/)
  await expect(comboboxes.nth(1)).toHaveText("Sandys Beach Resort")
  await expect(page.getByLabel("Use same fare for reverse route")).toBeChecked()
  await page.locator("#fare").fill("7.77")
  await shot(page, "134-c-set-fare-prefilled")
  await page.getByRole("button", { name: "Add Route" }).click()
  await expect(page).toHaveURL(/\/admin\/transport-routes$/, { timeout: 60_000 })
  const registered = page.getByRole("row").filter({ hasText: "₱7.77" })
  await expect(registered).toContainText("Sandys Beach Resort")
  await expect(registered).toContainText("Both ways")
  await shot(page, "134-d-registered")
  await page.goto(`${BASE}/admin/transport-routes?tab=missing`)
  await expect(page.getByRole("region", { name: "Routes Needing Fare Information" }).getByRole("row").filter({ hasText: "Sandys Beach Resort" }).filter({ hasText: /BEAT Naawan Resort|Berteri Resort/ })).toHaveCount(0)
})

test("#142 final itinerary: only Save As (PNG/PDF), Back to Edit and New Plan — no Save, share link or Print", async ({ page }) => {
  await openAutomated(page)
  await pickDateAndDays(page, 1)
  await fillRestAndGenerate(page)
  const hero = page.getByRole("region", { name: "Itinerary header" })
  const draftBadge = hero.getByText("Draft", { exact: true })
  await expect(draftBadge).toBeVisible()

  // Finalize asks first; Cancel keeps the draft
  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  const confirm = page.getByRole("dialog")
  await expect(confirm.getByText("Finalize your itinerary?")).toBeVisible()
  await confirm.getByRole("button", { name: "Keep Editing" }).click()
  await expect(draftBadge).toBeVisible()
  await expect(page.getByText("Finalized", { exact: true })).toHaveCount(0)

  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByText("Finalized", { exact: true }).first()).toBeVisible()

  // Only three actions
  await expect(hero.getByRole("button")).toHaveText(["Back to Itinerary", "Save As", "Back to Edit", "Save Itinerary"]) // #214, #243
  for (const gone of [/^Save$/, /Copy Link/, /^Print$/, /Save as Draft/, /View Saved/]) await expect(page.getByRole("button", { name: gone })).toHaveCount(0)
  await expect(page.getByRole("link", { name: /View Saved/ })).toHaveCount(0)
  await hero.scrollIntoViewIfNeeded()
  await shot(page, "142-a-final-actions")
  await page.getByRole("button", { name: "Save As" }).click()
  await expect(page.getByRole("menuitem")).toHaveText(["Save as PDF", "Save as PNG"])
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "142-b-save-as-menu")
  const [png] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PNG" }).click()])
  expect(png.suggestedFilename()).toMatch(/\.png$/)

  // Back to Edit → editable draft; New Plan → start over
  await page.getByRole("button", { name: "Back to Edit" }).click()
  await expect(draftBadge).toBeVisible()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ })).toHaveCount(1)
  // Back to Itinerary → the main Itinerary page, without reopening the pop-up (#243)
  await hero.getByRole("button", { name: /Back to Itinerary/ }).click()
  await expect(page.getByRole("button", { name: /Plan My Itinerary/ })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole("dialog")).toHaveCount(0)
})

// #147's /activities and /activities/<activity> pages were removed by #161 (now redirects, see #161)

// Simulated dropped connections (lib/db/fault-injection.ts): the dev server must run with E2E_DB_FAULT_FILE
async function dbFault(faults: { op: string; when: "before" | "after"; times?: number; skip?: number }[]) {
  const { writeFileSync } = await import("fs")
  writeFileSync(process.env.E2E_DB_FAULT_FILE!, JSON.stringify(faults.map((f) => ({ times: 1, ...f }))))
}

test("#154 a save that loses the connection shows a clear message and keeps the form; trying again saves", async ({ page }) => {
  test.skip(!process.env.E2E_DB_FAULT_FILE, "needs the dev server and the test run started with E2E_DB_FAULT_FILE")
  await dbFault([])
  await adminLogin(page)
  await page.goto(`${BASE}/admin/transport-routes/new`)
  const pick = async (i: number, name: string) => {
    await page.getByRole("combobox").nth(i).click()
    await page.getByRole("option", { name, exact: true }).click()
  }
  await pick(0, "Elson's Peak")
  await pick(1, "Kanapulan Falls")
  await page.locator("#fare").fill("7.77")

  // The save hits a dropped connection
  await dbFault([{ op: "TransportRoute.create", when: "before" }])
  await page.getByRole("button", { name: "Add Route" }).click()
  await expect(page.getByText("Not saved — the connection was lost for a moment. Please try again.")).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText("Something went wrong")).toHaveCount(0)
  // Nothing typed is lost
  await expect(page).toHaveURL(/\/admin\/transport-routes\/new$/)
  await expect(page.getByRole("combobox").nth(0)).toHaveText("Elson's Peak")
  await expect(page.getByRole("combobox").nth(1)).toHaveText("Kanapulan Falls")
  await expect(page.locator("#fare")).toHaveValue("7.77")
  await shot(page, "154-a-connection-lost-message")

  // Trying again saves it, once
  await page.getByRole("button", { name: "Add Route" }).click()
  await expect(page.getByText("Route created!")).toBeVisible({ timeout: 60_000 })
  await expect(page).toHaveURL(/\/admin\/transport-routes$/, { timeout: 60_000 })
  // Saved once (the #134 test may have its own ₱7.77 route on the list)
  await expect(page.getByRole("row").filter({ hasText: "Elson's Peak" }).filter({ hasText: "Kanapulan Falls" }).filter({ hasText: "₱7.77" })).toHaveCount(1)
  await shot(page, "154-b-saved-on-retry")
})

test("#155 reviews and check-ins survive a dropped connection and are never saved twice", async ({ page, browser }) => {
  test.skip(!process.env.E2E_DB_FAULT_FILE || !process.env.E2E_FIXTURES || !process.env.E2E_STAY_MANAGER_EMAIL, "needs E2E_DB_FAULT_FILE and the throwaway spot/stay managers (fixtures 20, 24)")
  const run = Date.now().toString(36)
  const firstComment = `Lovely pool, came back twice. ${run} (E2E delete me)`
  const stayComment = `Quiet room, friendly staff. ${run} (E2E delete me)`
  const visitor = `Save Once ${run} (E2E delete me)`
  await dbFault([])
  // Reviews go to the throwaway stay manager's own hidden inn, who counts them at the end (#165: admins no
  // longer see establishment reviews; a hidden spot takes no reviews, and a real one would notify its real manager)
  const main = page.locator("#main-content")
  const openStayReview = async () => {
    await page.goto(`${BASE}/accommodations/review/e2e00000000000000000000000000024`)
    await expect(main.getByRole("form", { name: "Accommodation Review" })).toBeVisible({ timeout: 60_000 })
  }

  // 1. The review is written, then the connection drops before the answer → it's found, shown as sent, saved once
  await openStayReview()
  await main.getByRole("button", { name: "Rate 5 out of 5 stars" }).click()
  await main.locator("#comment").fill(firstComment)
  await main.locator("#visitorName").fill("E2E Guest")
  await dbFault([{ op: "AccommodationFeedback.create", when: "after" }])
  await main.getByRole("button", { name: "Submit Review" }).click()
  await expect(main.getByRole("heading", { name: "Review Submitted Successfully!" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "155-a-review-sent-despite-drop")

  // 2. Written, and even the check afterwards fails → clear message; pressing Submit again → sent, still once
  await openStayReview()
  await main.getByRole("button", { name: "Rate 4 out of 5 stars" }).click()
  await main.locator("#comment").fill(stayComment)
  await main.locator("#visitorName").fill(`Guest ${run}`)
  await dbFault([
    { op: "AccommodationFeedback.create", when: "after" },
    { op: "AccommodationFeedback.findUnique", when: "before", skip: 1, times: 2 }, // the check after the drop (and its one retry)
  ])
  await main.getByRole("button", { name: "Submit Review" }).click()
  await expect(main.getByText("Not saved — the connection was lost for a moment. Please try again.")).toBeVisible({ timeout: 60_000 })
  await expect(main.locator("#comment")).toHaveValue(stayComment) // nothing typed is lost
  await shot(page, "155-b-message-then-retry")
  await main.getByRole("button", { name: "Submit Review" }).click()
  await expect(main.getByRole("heading", { name: "Review Submitted Successfully!" })).toBeVisible({ timeout: 60_000 })

  // 3. QR check-in: the connection drops before it's written → tried again automatically, saved once
  await dbFault([{ op: "VisitorLog.create", when: "before" }])
  await page.goto(`${BASE}/visit/beat-naawan-resort`)
  await page.getByRole("radiogroup").getByRole("radio", { name: /^Tourist Spot Visit/ }).click({ timeout: 60_000 })
  await page.getByRole("button", { name: "Next", exact: true }).click()
  await page.locator("#visitorName").fill(visitor)
  await page.locator("#groupSize").fill("2")
  await page.locator("#maleCount").fill("1")
  await page.locator("#femaleCount").fill("1")
  await page.locator("#residence").fill("Cagayan de Oro City")
  await pickProvince(page)
  await page.getByRole("button", { name: /Submit Check-in/ }).click()
  await expect(page.getByRole("heading", { name: "Check-In Successful!" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "155-c-check-in-saved")
  await dbFault([])

  // Exactly one of each is stored, and one notification per review
  await adminLogin(page)
  await page.goto(`${BASE}/admin/visitors?search=${encodeURIComponent(run)}`)
  await expect(page.locator("tbody tr").filter({ hasText: visitor.slice(0, 20) })).toHaveCount(1, { timeout: 30_000 })
  const asManager = async (email: string, password: string) => {
    const ctx = await browser.newContext()
    const p = await ctx.newPage()
    await p.goto(`${BASE}/admin/login`)
    await p.locator("#email").fill(email)
    await p.locator("#password").fill(password)
    await p.locator('button[type="submit"]').first().click()
    await p.waitForURL(/\/manager/, { timeout: 60_000 })
    return { p, ctx }
  }
  const stay = await asManager(process.env.E2E_STAY_MANAGER_EMAIL!, process.env.E2E_STAY_MANAGER_PASSWORD!)
  // One notification for the accommodation review, though it was submitted twice
  await stay.p.goto(`${BASE}/manager/notifications`)
  const notif = stay.p.locator("[data-notification]").filter({ hasText: "New Accommodation Review Received" }).filter({ hasText: `Guest ${run} left a 4-star review` })
  await expect(notif).toHaveCount(1, { timeout: 60_000 })
  // It opens that inn's reviews: each review is there once
  await notif.click()
  await stay.p.waitForURL(/\/manager\/accommodations\/feedback/, { timeout: 60_000 })
  await expect(stay.p.getByText(firstComment)).toHaveCount(1, { timeout: 60_000 })
  await expect(stay.p.getByText(stayComment)).toHaveCount(1)
  await shot(stay.p, "155-d-saved-once")
  await stay.ctx.close()
})

test("#163/#164 Travel Guide: admin builds ordered rides from Naawan Bus Terminal; the spot page shows them with fares, then Plan My Itinerary", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "adds a travel guide to BEAT Naawan Resort and deletes it — evidence runs only")
  test.setTimeout(240_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/travel-guides`)
  // Standalone menu next to Itinerary Management
  await expect(page.locator("aside nav").getByRole("link", { name: "Travel Guide", exact: true })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("heading", { level: 1, name: "Travel Guide" })).toBeVisible()
  const existing = page.getByRole("row", { name: /BEAT Naawan Resort/ })
  test.skip(await existing.count() > 0, "BEAT Naawan Resort already has a real Travel Guide — leave it alone")
  await page.getByRole("link", { name: "Add Travel Guide" }).click()

  // Add (the #239 editor): tourist spot, fixed start, the ride with its registered fare, instructions
  const form = page.getByRole("form", { name: "Travel Guide" })
  await expect(form).toBeVisible({ timeout: 60_000 })
  await expect(form.locator("#guideStart")).toHaveValue("Naawan Bus Terminal")
  await form.locator("#guideSpot").selectOption({ label: "BEAT Naawan Resort" })
  await form.getByRole("checkbox", { name: "Bajaj" }).check()
  await expect(form.getByRole("region", { name: "Select Fare Route" })).toContainText("₱15.00") // from Transport Fare Routes, no duplicate fare record
  await form.getByRole("button", { name: "Use suggested steps" }).click()
  await shot(page, "163-a-add-travel-guide", true)
  await form.getByRole("button", { name: "Save Travel Guide" }).click()

  // Listed: transportation, total, status
  await page.waitForURL(/\/admin\/travel-guides$/, { timeout: 60_000 })
  const row = page.getByRole("row", { name: /BEAT Naawan Resort/ })
  await expect(row).toBeVisible({ timeout: 60_000 })
  await expect(row).toContainText("Bajaj")
  await expect(row).toContainText("₱15")
  await expect(row).toContainText("Active")
  await shot(page, "163-b-travel-guide-list")

  try {
    // Public spot page: the guide beside About, above Location & Contact, then Plan My Itinerary
    await page.goto(`${BASE}/destinations/beat-naawan-resort`)
    const guide = page.getByRole("region", { name: "Travel Guide" })
    await expect(guide).toBeVisible({ timeout: 60_000 })
    await expect(guide.getByText("Naawan Bus Terminal", { exact: true })).toBeVisible()
    const steps = guide.getByRole("list", { name: "Travel steps" }).getByRole("listitem")
    await expect(steps).toHaveCount(3)
    await expect(steps.nth(0)).toContainText("From Naawan Bus Terminal, take a Bajaj.")
    await expect(steps.nth(2)).toContainText("Get off at BEAT Naawan Resort.")
    await expect(guide).toContainText("Bajaj: ₱15.00 (Registered Fare)")
    const [g, loc, about] = await Promise.all([guide.boundingBox(), page.getByRole("region", { name: "Location & Contact" }).boundingBox(), page.getByRole("region", { name: "About BEAT Naawan Resort" }).boundingBox()])
    expect(g!.y).toBeLessThan(loc!.y) // above Location & Contact
    expect(Math.abs(g!.y - about!.y)).toBeLessThan(40) // level with About
    expect(g!.x).toBeGreaterThan(about!.x + about!.width) // in the right sidebar
    const plan = page.getByRole("link", { name: "Plan My Itinerary" })
    await expect(plan).toHaveCount(1) // the one button, now under the guide
    await guide.scrollIntoViewIfNeeded()
    await shot(page, "164-a-spot-travel-guide")

    // Plan My Itinerary: the planner with this spot chosen and the bus terminal as the start
    await plan.click()
    await page.waitForURL(/\/itinerary\?spot=beat-naawan-resort/, { timeout: 60_000 })
    // The planner pop-up opens on Choose My Tourist Spots with this spot already chosen (#162 §14)
    const dlg = page.getByRole("dialog")
    // #317: Trip Details first, starting at the terminal; the spot is already on Day 1
    await expect(dlg.getByLabel("Starting Point")).toHaveValue("bus-terminal", { timeout: 60_000 })
    await dlg.getByRole("button", { name: /Next: Tourist Spots/ }).click()
    await expect(dlg.getByRole("button", { name: "BEAT Naawan Resort", exact: true })).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 })
    await shot(page, "164-b-planner-with-spot")
  } finally {
    // Delete (the spot then shows "Travel Guide Not Available")
    await page.goto(`${BASE}/admin/travel-guides`)
    await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button", { name: "Delete" }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Delete Guide" }).click()
    // The dialog hides the table while open, so wait for it to close before checking the row is gone
    await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 30_000 })
    await expect(page.locator("tbody tr", { hasText: "BEAT Naawan Resort" })).toHaveCount(0, { timeout: 30_000 })
  }
  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  await expect(page.getByRole("region", { name: "Travel Guide" })).toContainText("Travel Guide Not Available", { timeout: 60_000 })
  await expect(page.getByRole("link", { name: "Plan My Itinerary" })).toBeVisible()
})

test("#183 picking Naawan Bus Terminal as the starting point uses its registered fare routes", async ({ page }) => {
  // Ready-made plans start at the terminal's own location
  await openAutomated(page)
  await page.getByRole("dialog").getByRole("button", { name: /Complete Tourism Circuit/i }).click({ timeout: 60_000 })
  await generateReady(page) // Trip Details → Route Order Preference (#243, #265)
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  // The terminal is the starting point, not an unknown custom location
  await expect(page.getByText(/No registered fare from your starting point/)).toHaveCount(0)
  await shot(page, "183-a-terminal-start")

  // Plan My Itinerary on BEAT starts at the terminal too: its registered ₱15 Bajaj fare prices the first ride
  await page.goto(`${BASE}/itinerary?spot=beat-naawan-resort`)
  await page.getByRole("dialog").getByRole("button", { name: /Next: Tourist Spots/ }).click({ timeout: 60_000 })
  await chooseDays(page, [["BEAT Naawan Resort", "Berteri Resort"]]) // #317: BEAT is already on Day 1
  await fillPanels(page)
  await expect(page.getByText(/No registered fare from your starting point/)).toHaveCount(0)
  await openRides(page)
  const firstRide = page.getByLabel("Travel to this stop").first()
  await expect(firstRide).toContainText(/Bajaj\s*•.*₱15\.00 \(Registered Fare\)/)
  await firstRide.scrollIntoViewIfNeeded()
  await shot(page, "183-b-plan-from-spot-priced")
})

test("#169 Admin Dashboard has no Add Spot button; Tourist Spots still adds spots", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("link", { name: /Add Spot/ })).toHaveCount(0)
  await expect(page.getByText("Total Visitors").first()).toBeVisible() // the rest of the dashboard is there (#245)
  await shot(page, "169-a-dashboard")
  await page.goto(`${BASE}/admin/destinations`)
  await expect(page.getByRole("link", { name: /Add (Tourist )?Spot/ }).first()).toBeVisible({ timeout: 60_000 })
  await shot(page, "169-b-tourist-spots-add")
})

test("#160 admin sidebar: Things to Do and Events stand alone; Itinerary Management group", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const nav = page.locator("aside nav")
  await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible({ timeout: 60_000 })
  // Top-level order, top to bottom
  const entries = [
    nav.getByRole("link", { name: "Dashboard" }),
    nav.getByRole("button", { name: /^Establishments/ }),
    nav.getByRole("link", { name: "Things to Do", exact: true }),
    nav.getByRole("link", { name: "Events", exact: true }),
    nav.getByRole("button", { name: /^Itinerary Management/ }),
    nav.getByRole("button", { name: /^Visitors & Reviews/ }),
    nav.getByRole("button", { name: /^Reports/ }),
    nav.getByRole("button", { name: /^System/ }),
  ]
  const ys = []
  for (const e of entries) ys.push((await e.boundingBox())!.y)
  expect(ys).toEqual([...ys].sort((a, b) => a - b))
  // The old group and labels are gone; Things to Do and Events are links, not groups
  await expect(nav.getByRole("button", { name: /Activities & Itinerary/ })).toHaveCount(0)
  await expect(nav.getByRole("link", { name: "Activities", exact: true })).toHaveCount(0)
  await expect(nav.getByRole("link", { name: "Events Ads" })).toHaveCount(0)
  await expect(nav.getByRole("button", { name: /^Things to Do|^Events/ })).toHaveCount(0)
  // Itinerary Management holds exactly the two pages
  const group = nav.getByRole("button", { name: /^Itinerary Management/ })
  await expect(group).toHaveAttribute("aria-expanded", "false") // collapsed until clicked (#268)
  await group.click()
  await expect(group).toHaveAttribute("aria-expanded", "true")
  for (const l of ["Transport Fare Routes", "Itinerary Themes"]) await expect(nav.getByRole("link", { name: l })).toBeVisible()
  await shot(page, "160-a-sidebar")

  // Things to Do opens the Activity Review (#246); Events opens the events page
  await nav.getByRole("link", { name: "Things to Do", exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/activities$/, { timeout: 60_000 })
  await expect(page.getByRole("table")).toBeVisible({ timeout: 60_000 })
  await expect(nav.getByRole("link", { name: "Things to Do", exact: true })).toHaveAttribute("aria-current", "page")
  await shot(page, "160-b-things-to-do")
  await nav.getByRole("link", { name: "Events", exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/events-ads$/, { timeout: 60_000 })
  await expect(nav.getByRole("link", { name: "Events", exact: true })).toHaveAttribute("aria-current", "page")
  await page.goto(`${BASE}/admin/transport-routes`)
  await openGroup(nav, "Itinerary Management")
  await expect(nav.getByRole("link", { name: "Transport Fare Routes" })).toHaveAttribute("aria-current", "page", { timeout: 60_000 })
  await shot(page, "160-c-itinerary-management")
})

test("#166 Accounts Management: Activate/Deactivate managers with confirmation; deactivated can't sign in, open session continues", async ({ page, browser }) => {
  test.skip(!process.env.E2E_ACCOUNT_FIXTURE, "needs tests/e2e/support/fixture166.ts create")
  const email = "e2e.deactivate.manager@lakbaynaawan.test"
  const password = "E2eDeactPass1"
  const signIn = async (p: Page) => {
    await p.goto(`${BASE}/admin/login`)
    await p.locator("#email").fill(email)
    await p.locator("#password").fill(password)
    await p.locator('button[type="submit"]').first().click()
  }
  // The manager already has a session open
  const managerCtx = await browser.newContext()
  const manager = await managerCtx.newPage()
  await signIn(manager)
  await manager.waitForURL(/\/manager/, { timeout: 60_000 })

  await adminLogin(page)
  await page.goto(`${BASE}/admin/users`)
  await expect(page.getByRole("heading", { level: 1, name: "Accounts Management" })).toBeVisible({ timeout: 60_000 })
  await expect(page.locator("aside nav").getByRole("link", { name: "Accounts", exact: true })).toHaveAttribute("aria-current", "page")
  await expect(page.getByRole("button", { name: /Delete/ })).toHaveCount(0)
  // Admin accounts have no Activate/Deactivate
  const adminRow = page.getByRole("table").getByRole("row").filter({ hasText: "admin@lakbaynaawan.ph" })
  await expect(adminRow.getByRole("button")).toHaveCount(0)
  await page.getByRole("textbox", { name: "Search" }).fill("e2e.deactivate")
  const row = page.getByRole("table").getByRole("row").filter({ hasText: email })
  await expect(row).toContainText("Active", { timeout: 30_000 })
  await shot(page, "166-a-accounts-management")

  // Cancel changes nothing
  await row.getByRole("button", { name: /^Deactivate/ }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "Deactivate Account" })).toBeVisible()
  await expect(dialog).toContainText("Are you sure you want to deactivate this Manager account?")
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "166-b-deactivate-confirm")
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(row.getByRole("button", { name: /^Deactivate/ })).toBeVisible()

  // Deactivate
  await row.getByRole("button", { name: /^Deactivate/ }).click()
  await dialog.getByRole("button", { name: "Deactivate", exact: true }).click()
  await expect(row.getByRole("button", { name: /^Activate/ })).toBeVisible({ timeout: 30_000 })
  await expect(row).toContainText("Inactive")
  await shot(page, "166-c-deactivated")

  // The open session continues; a new sign-in is refused
  await manager.reload()
  await expect(manager).toHaveURL(/\/manager/)
  await expect(manager.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 })
  const freshCtx = await browser.newContext()
  const fresh = await freshCtx.newPage()
  await signIn(fresh)
  await fresh.waitForTimeout(4000)
  await expect(fresh).toHaveURL(/\/admin\/login/)
  await shot(fresh, "166-d-deactivated-cannot-sign-in")

  // Activate → signs in again
  await row.getByRole("button", { name: /^Activate/ }).click()
  await expect(dialog.getByRole("heading", { name: "Activate Account" })).toBeVisible()
  await expect(dialog).toContainText("Are you sure you want to activate this Manager account?")
  await dialog.getByRole("button", { name: "Activate", exact: true }).click()
  await expect(row.getByRole("button", { name: /^Deactivate/ })).toBeVisible({ timeout: 30_000 })
  await expect(row).not.toContainText("Inactive")
  await signIn(fresh)
  await fresh.waitForURL(/\/manager/, { timeout: 60_000 })
  await managerCtx.close()
  await freshCtx.close()
})

test("#158 Events: own list and details pages; the category is only a label", async ({ page }) => {
  await page.goto(`${BASE}/`)
  await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Events", exact: true }).click()
  await expect(page).toHaveURL(/\/events$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Eventsin Naawan")
  const card = page.locator('a[href^="/events/"]').first()
  await expect(card).toBeVisible({ timeout: 60_000 })
  await imagesLoaded(page)
  await shot(page, "158-a-events-page")
  // Opens its own details, not a Things to Do page
  await card.click()
  await expect(page).toHaveURL(/\/events\/[^/]+$/, { timeout: 60_000 })
  await expect(page.locator('dl[aria-label="Event details"]')).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("link", { name: "Events" })).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "158-b-event-details")
  await page.goto(`${BASE}/events/does-not-exist`)
  await expect(page.getByText("Page Not Found")).toBeVisible({ timeout: 60_000 })
})

test("#161 Things to Do: renamed everywhere; no public Activities directory, old links redirect; Festival isn't a Thing to Do", async ({ page }) => {
  // Public: no Activities in the navigation; old links don't break
  await page.goto(`${BASE}/`)
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Activities" })).toHaveCount(0, { timeout: 60_000 })
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Activities" })).toHaveCount(0)
  await page.goto(`${BASE}/activities`)
  await expect(page).toHaveURL(/\/events$/, { timeout: 60_000 })
  await page.goto(`${BASE}/activities/swimming`)
  await expect(page).toHaveURL(/\/destinations$/, { timeout: 60_000 })
  await expect(page.getByText("Page Not Found")).toHaveCount(0)

  // Tourist Spot Details: Things to Do tab and section, only this spot's, View Details kept
  await page.goto(`${BASE}/destinations/${TTD_SPOT.slug}`)
  await expect(page.getByRole("link", { name: "Things to Do", exact: true }).first()).toBeVisible({ timeout: 60_000 })
  const section = page.getByRole("heading", { name: "Things to Do" })
  await section.scrollIntoViewIfNeeded()
  await expect(page.getByText("Activities Offered")).toHaveCount(0)
  await expect(page.getByText("View Details").first()).toBeVisible()
  await shot(page, "161-a-tourist-spot-things-to-do")
  await page.locator('a[href*="/things-to-do/"]').first().click() // #246: own page per activity
  await expect(page.getByRole("link", { name: `Back to ${TTD_SPOT.name}` })).toBeVisible({ timeout: 60_000 })
  await page.getByRole("link", { name: `Back to ${TTD_SPOT.name}` }).click()
  await expect(page).toHaveURL(new RegExp(`/destinations/${TTD_SPOT.slug}#things-to-do$`), { timeout: 60_000 })

  // Admin: Things to Do is now the Activity Review (#246); no categories to add
  await adminLogin(page)
  await page.goto(`${BASE}/admin/activities`)
  await expect(page.getByRole("heading", { level: 1, name: "Things to Do – Activity Review" })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("link", { name: "Add Category" })).toHaveCount(0)
  await expect(page.getByRole("table", { name: "Activities to review" })).toBeVisible()
  await shot(page, "161-b-admin-things-to-do")
})

test("#174 Admin login: blurred sunset, branding left, thin divider, sign-in card right; stacks on mobile", async ({ page }) => {
  await page.goto(`${BASE}/admin/login`)
  const brand = page.getByRole("img", { name: "Naawan is Home" })
  const card = page.getByRole("region", { name: "Staff sign in" })
  await expect(brand).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible() // #191
  // The same fields and button as before
  for (const sel of ["#email", "#password", 'button[type="submit"]']) await expect(page.locator(sel).first()).toBeVisible()
  // Desktop: branding on the left, card on the right, level with each other, divider between
  const [b, c] = await Promise.all([brand.boundingBox(), card.boundingBox()])
  expect(b!.x + b!.width).toBeLessThan(c!.x)
  expect(Math.abs(b!.y + b!.height / 2 - (c!.y + c!.height / 2))).toBeLessThan(60)
  const divider = page.locator("div[aria-hidden].w-px")
  await expect(divider).toBeVisible()
  const d = await divider.boundingBox()
  expect(d!.width).toBeLessThanOrEqual(2)
  expect(d!.x).toBeGreaterThan(b!.x + b!.width)
  expect(d!.x).toBeLessThan(c!.x)
  // The background is the blurred sunset
  expect(await page.locator('img[src*="itinerary-sunset"]').evaluate((el) => getComputedStyle(el).filter)).toMatch(/blur\(/)
  await page.waitForLoadState("networkidle")
  await shot(page, "174-a-admin-login-desktop")

  // Tablet and phone: stacked, nothing cut off, the form still usable
  for (const [w, h, name] of [[820, 1180, "tablet"], [390, 844, "mobile"]] as const) {
    await page.setViewportSize({ width: w, height: h })
    const [b2, c2] = await Promise.all([brand.boundingBox(), card.boundingBox()])
    expect(b2!.y + b2!.height).toBeLessThanOrEqual(c2!.y + 1) // branding above the card
    expect(c2!.x).toBeGreaterThanOrEqual(0)
    expect(c2!.x + c2!.width).toBeLessThanOrEqual(w)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await expect(divider).toBeHidden()
    await shot(page, `174-b-admin-login-${name}`)
  }
  // Signing in still works
  await page.setViewportSize({ width: 1440, height: 900 })
  await adminLogin(page)
})

test("#167 Peak Visitor Analytics: busiest weekday/date/month, daily and monthly charts, period and spot filters; managers see only theirs", async ({ page, browser }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin/reports?peak=custom&peakFrom=2026-08-01&peakTo=2026-08-31`)
  const peak = page.getByRole("region", { name: "Peak Visitor Analytics" })
  await expect(peak.getByRole("heading", { name: "Peak Visitor Analytics" })).toBeVisible({ timeout: 60_000 })
  // Filters above the cards, cards above the charts
  await expect(peak.getByRole("group", { name: "Period" }).getByRole("button")).toHaveText(["This Week", "This Month", "This Year", "Custom Date Range"])
  await expect(peak.getByRole("button", { name: "Custom Date Range" })).toHaveAttribute("aria-pressed", "true")
  for (const c of ["Busiest Weekday", "Busiest Date", "Busiest Month"]) await expect(peak.getByRole("group", { name: c })).toContainText(/\d+ visitors?/)
  await expect(peak.getByRole("group", { name: "Busiest Month" })).toContainText("August 2026") // the only month in the range
  await expect(peak.getByRole("group", { name: "Busiest Date" })).toContainText(/August \d+, 2026/)
  for (const ch of ["Daily Visitor Trends", "Monthly Visitor Trends"]) await expect(peak.getByRole("img", { name: ch })).toBeVisible()
  const [f, card, chart] = await Promise.all([
    peak.getByRole("group", { name: "Period" }).boundingBox(),
    peak.getByRole("group", { name: "Busiest Weekday" }).boundingBox(),
    peak.getByRole("img", { name: "Daily Visitor Trends" }).boundingBox(),
  ])
  expect(f!.y).toBeLessThan(card!.y)
  expect(card!.y).toBeLessThan(chart!.y)
  await peak.scrollIntoViewIfNeeded()
  await shot(page, "167-a-admin-august")

  // A specific tourist spot
  const spotSelect = peak.getByRole("combobox", { name: "Tourist Spot" })
  await expect(spotSelect.locator("option").first()).toHaveText("All Tourist Spots")
  await spotSelect.selectOption({ label: "BEAT Naawan Resort" })
  await expect(page).toHaveURL(/peakSpot=/, { timeout: 60_000 })
  await expect(peak).toContainText("BEAT Naawan Resort", { timeout: 60_000 })
  const beatId = new URL(page.url()).searchParams.get("peakSpot")!
  await shot(page, "167-b-admin-one-spot")

  // This Year; and a period with no check-ins
  await peak.getByRole("button", { name: "This Year" }).click()
  await expect(page).toHaveURL(/peak=year/, { timeout: 60_000 })
  await expect(peak.getByRole("button", { name: "This Year" })).toHaveAttribute("aria-pressed", "true")
  await page.goto(`${BASE}/admin/reports?peak=custom&peakFrom=2020-01-01&peakTo=2020-01-31`)
  await expect(peak.getByRole("status")).toContainText("No Visitor Data Available", { timeout: 60_000 })

  // Mobile: cards stack, nothing cut off
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/admin/reports?peak=year`)
  await peak.scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await shot(page, "167-c-admin-mobile")
  await page.setViewportSize({ width: 1440, height: 900 })

  // Manager: only their own tourist spot, even when another spot's id is in the URL
  test.skip(!process.env.E2E_SPOT_MANAGER_EMAIL, "manager part needs the throwaway spot manager (fixture20)")
  const ctx = await browser.newContext()
  const mgr = await ctx.newPage()
  await mgr.goto(`${BASE}/admin/login`)
  await mgr.locator("#email").fill(process.env.E2E_SPOT_MANAGER_EMAIL!)
  await mgr.locator("#password").fill(process.env.E2E_SPOT_MANAGER_PASSWORD!)
  await mgr.locator('button[type="submit"]').first().click()
  await mgr.waitForURL(/\/manager/, { timeout: 60_000 })
  await mgr.goto(`${BASE}/manager?peak=year&peakSpot=${beatId}`)
  const mine = mgr.getByRole("region", { name: "Peak Visitor Analytics" })
  await expect(mine).toContainText("Test Cove (E2E delete me)", { timeout: 60_000 })
  await expect(mine).not.toContainText("BEAT Naawan Resort")
  await expect(mine.getByRole("combobox", { name: "Tourist Spot" })).toHaveCount(0) // one spot, nothing to pick
  await expect(mine.getByRole("status")).toContainText("No Visitor Data Available") // the test spot has no check-ins
  await mine.scrollIntoViewIfNeeded()
  await shot(mgr, "167-d-manager-own-spot")
  await ctx.close()
})

test("#175 responsive: no page wider than a phone or tablet, tablet menu, every table column, dialogs fit, register progress", async ({ page }) => {
  test.setTimeout(420_000)
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)
  const PUBLIC = ["/", "/destinations", "/destinations/beat-naawan-resort", "/dining", "/dining/barns-brews-cafe", "/accommodations", "/accommodations/beat-naawan-resort",
    "/events", "/map", "/itinerary", "/register", "/review/beat-naawan-resort", "/visit/beat-naawan-resort", "/about", "/contact"]
  const ADMIN = ["/admin", "/admin/applications", "/admin/destinations", "/admin/dining", "/admin/accommodations", "/admin/activities", "/admin/events-ads",
    "/admin/transport-routes", "/admin/ai-themes", "/admin/visitors", "/admin/reports", "/admin/users", "/admin/notifications", "/admin/audit-logs", "/admin/settings/categories"]

  // Public pages at phone and tablet width
  for (const [w, h] of [[390, 844], [820, 1180]] as const) {
    await page.setViewportSize({ width: w, height: h })
    for (const r of PUBLIC) {
      await page.goto(`${BASE}${r}`, { timeout: 120_000 })
      expect(await fits(), `${r} at ${w}px`).toBe(true)
    }
  }
  // Tablet: the menu button replaces the full menu, and opens every link
  await page.setViewportSize({ width: 820, height: 1180 })
  await page.goto(`${BASE}/`)
  await expect(page.getByRole("navigation", { name: "Main navigation" })).toBeHidden()
  await page.getByRole("button", { name: "Open navigation menu" }).click()
  const sheet = page.getByRole("dialog")
  for (const l of ["Tourist Spots", "Dining", "Accommodation", "Events", "Map", "Itinerary"]) await expect(sheet.getByRole("link", { name: l, exact: true })).toBeVisible()
  await shot(page, "175-a-tablet-menu")
  await page.keyboard.press("Escape")

  // Phone: Register shows its Application Progress (no longer hidden)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/register`)
  await expect(page.getByRole("navigation", { name: "Application progress" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "175-b-register-phone")

  // Admin at phone width: every page fits; tables keep every column and scroll sideways
  await adminLogin(page)
  for (const r of ADMIN) {
    await page.goto(`${BASE}${r}`, { timeout: 120_000 })
    expect(await fits(), `${r} at 390px`).toBe(true)
  }
  await page.goto(`${BASE}/admin/destinations`)
  const table = page.getByRole("table")
  for (const h of ["Category", "Status", "Manager"]) await expect(table.getByRole("columnheader", { name: h })).toHaveCount(1)
  await expect(table.getByRole("columnheader", { name: "Featured" })).toHaveCount(0) // #284
  const box = page.locator('[data-slot="table-container"]').first()
  expect(await box.evaluate((el) => el.scrollWidth > el.clientWidth && getComputedStyle(el).overflowX === "auto")).toBe(true)
  await box.evaluate((el) => el.scrollTo({ left: el.scrollWidth }))
  await expect(table.getByRole("columnheader", { name: "Manager" })).toBeInViewport()
  await shot(page, "175-c-admin-table-phone")

  // A long dialog on a short phone screen: fits, scrolls, and Save is reachable
  await page.setViewportSize({ width: 375, height: 640 })
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: /^Add Event$/ }).first().click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "Create Event" })).toBeVisible()
  const d = await dialog.boundingBox()
  expect(d!.y).toBeGreaterThanOrEqual(0)
  expect(d!.y + d!.height).toBeLessThanOrEqual(640 + 1)
  expect(d!.x).toBeGreaterThanOrEqual(0)
  expect(d!.x + d!.width).toBeLessThanOrEqual(375 + 1)
  const save = dialog.getByRole("button", { name: "Save Event" })
  await save.scrollIntoViewIfNeeded()
  await expect(save).toBeInViewport()
  await shot(page, "175-d-dialog-phone")
  await dialog.getByRole("button", { name: "Cancel" }).click()
})

test("#165 feedback: homepage Share Your Feedback → admin only; establishment reviews → their manager", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES || !process.env.E2E_STAY_MANAGER_EMAIL, "needs the throwaway stay manager (fixture24) and tests/e2e/support/cleanup165.ts after")
  const run = Date.now().toString(36)
  const tourism = `Please add more benches at the boulevard. ${run} (E2E delete me)`
  const review = `Clean rooms and a quiet street. ${run} (E2E delete me)`

  // 1. Homepage: Naawan Tourism Feedback pop-up (#244); no sign-in
  await page.goto(`${BASE}/`)
  await page.getByRole("button", { name: "Naawan Tourism Feedback" }).click({ timeout: 60_000 })
  const section = page.getByRole("dialog")
  await section.getByRole("radio", { name: "Suggestion" }).check()
  await section.getByLabel("Your Feedback").fill(tourism)
  await shot(page, "165-a-share-your-feedback")
  await section.getByRole("button", { name: "Submit Feedback" }).click()
  await expect(section.getByRole("status")).toContainText("Thank you", { timeout: 60_000 })
  await shot(page, "165-b-feedback-sent")

  // 2. A review of the stay manager's own inn
  await page.goto(`${BASE}/accommodations/review/e2e00000000000000000000000000024`)
  const main = page.locator("#main-content")
  await main.getByRole("button", { name: "Rate 4 out of 5 stars" }).click({ timeout: 60_000 })
  await main.locator("#comment").fill(review)
  await main.locator("#visitorName").fill(`Guest ${run}`)
  await main.getByRole("button", { name: /Submit/ }).click()
  await expect(page.getByRole("heading", { name: "Review Submitted Successfully!" })).toBeVisible({ timeout: 60_000 })

  // 3. Admin: Naawan Tourism Feedback only — no establishment reviews anywhere
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const nav = page.locator("aside nav")
  await openGroup(nav, "Visitors & Reviews")
  await expect(nav.getByRole("link", { name: "Naawan Tourism Feedback" })).toBeVisible({ timeout: 60_000 })
  for (const gone of ["Feedback", "Dining Reviews", "Accommodation Reviews"]) await expect(nav.getByRole("link", { name: gone, exact: true })).toHaveCount(0)
  await expect(page.locator("main").getByText("Naawan Tourism Feedback", { exact: true }).first()).toBeVisible() // the dashboard panel
  for (const old of ["/admin/feedback", "/admin/dining-feedback", "/admin/accommodation-feedback"]) {
    await page.goto(`${BASE}${old}`)
    await expect(page).toHaveURL(/\/admin\/tourism-feedback$/, { timeout: 60_000 })
  }
  await expect(page.getByRole("heading", { level: 1, name: "Naawan Tourism Feedback" })).toBeVisible()
  const list = page.getByRole("list", { name: "Naawan Tourism Feedback" })
  await expect(list.getByRole("listitem").first()).toContainText(run) // newest first
  await expect(page.getByText(review)).toHaveCount(0)
  await shot(page, "165-c-admin-tourism-feedback")
  // Its notification opens that feedback; the review's doesn't reach admins
  await page.goto(`${BASE}/admin/notifications`)
  const notes = page.locator("[data-notification]")
  await expect(notes.filter({ hasText: "New Naawan Tourism Feedback" }).filter({ hasText: run })).toHaveCount(1, { timeout: 60_000 })
  await expect(notes.filter({ hasText: `Guest ${run}` })).toHaveCount(0)
  await notes.filter({ hasText: run }).getByRole("link").click()
  await expect(page).toHaveURL(/\/admin\/tourism-feedback\?highlight=/, { timeout: 60_000 })
  const item = page.locator('[aria-current="true"][id^="tf-"]')
  await expect(item).toContainText(run)
  await item.getByRole("button", { name: "Mark as Read" }).click()
  await expect(item).toHaveAttribute("data-feedback", "read", { timeout: 30_000 })

  // 4. The inn's manager: only their reviews, Approve / Hide, and the notification
  const ctx = await browser.newContext()
  const mgr = await ctx.newPage()
  await mgr.goto(`${BASE}/admin/login`)
  await mgr.locator("#email").fill(process.env.E2E_STAY_MANAGER_EMAIL!)
  await mgr.locator("#password").fill(process.env.E2E_STAY_MANAGER_PASSWORD!)
  await mgr.locator('button[type="submit"]').first().click()
  await mgr.waitForURL(/\/manager/, { timeout: 60_000 })
  await mgr.goto(`${BASE}/manager/notifications`)
  const note = mgr.locator("[data-notification]").filter({ hasText: `Guest ${run} left a 4-star review` })
  await expect(note).toHaveCount(1, { timeout: 60_000 })
  await expect(mgr.getByText("New Naawan Tourism Feedback")).toHaveCount(0)
  // The notification opens the reviewed inn's reviews, though the manager has two inns
  await note.click()
  await mgr.waitForURL(/\/manager\/accommodations\/feedback\?.*accommodationId=/, { timeout: 60_000 })
  const card = mgr.locator("div.rounded-2xl", { hasText: review }).last()
  await expect(card).toBeVisible({ timeout: 60_000 })
  await expect(mgr.getByText(review)).toHaveCount(1)
  await expect(mgr.getByText("Harbor Review Inn (E2E delete me)").first()).toBeVisible() // the reviewed inn's page
  await card.getByRole("button", { name: "Approve Review" }).click()
  await mgr.getByRole("dialog").getByRole("button", { name: "Approve Review" }).click()
  await expect(card.getByRole("button", { name: /Hide/ })).toBeVisible({ timeout: 30_000 })
  await shot(mgr, "165-d-manager-approved")
  await card.getByRole("button", { name: /Hide/ }).click()
  await mgr.getByRole("dialog").getByRole("button", { name: "Hide" }).click()
  await expect(card.getByRole("button", { name: "Approve Review" })).toBeVisible({ timeout: 30_000 })
  await ctx.close()
})

test("#4 admin login glass panel", async ({ page }) => {
  await page.goto(`${BASE}/admin/login`)
  await page.waitForLoadState("networkidle")
  await page.locator('input[type="email"]').first().fill("tourism.admin@example.com")
  await shot(page, "04-a-admin-login-desktop")
  await page.setViewportSize({ width: 390, height: 844 })
  await shot(page, "04-b-admin-login-mobile")
})

test("#5 register: pin auto-fills Address and Barangay", async ({ page }) => {
  await page.goto(`${BASE}/register`)
  await page.locator("#address").scrollIntoViewIfNeeded()
  await shot(page, "05-a-before-pin")

  // The map is inline now (v2 §6.2): click inside Naawan to drop the pin
  const map = page.locator(".leaflet-container").first()
  await map.scrollIntoViewIfNeeded()
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  const box = (await map.boundingBox())!
  await page.mouse.click(box.x + box.width / 2 + 10, box.y + box.height / 2 + 10)

  await expect(page.locator("#address")).toHaveValue(/Brgy\. .+, Naawan, Misamis Oriental/)
  await expect(page.locator("#barangay")).not.toHaveValue("")
  await page.locator("#address").scrollIntoViewIfNeeded()
  await shot(page, "05-b-after-pin")
})

test("#10 quarterly report: Q1 generates, DTA2M splits the quarter by month", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin/reports`)

  await page.getByRole("combobox").first().click()
  await page.getByRole("option", { name: "Quarterly" }).click()
  await page.locator('input[type="number"]').first().fill("2026")

  for (const [q, label] of [["1", "Q1 (Jan–Mar)"], ["2", "Q2 (Apr–Jun)"]] as const) {
    await page.getByRole("combobox").nth(1).click()
    await page.getByRole("option", { name: label }).click()
    await page.getByRole("button", { name: /Generate Report/ }).click()
    await expect(page.getByText(`Period: ${label} 2026`)).toBeVisible({ timeout: 20_000 })
    await expect(page.locator(".bg-red-50")).toHaveCount(0)
    await page.evaluate(() => window.scrollTo(0, 0))
    await shot(page, `10-${q}-report-q${q}`)

    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("link", { name: /Export Tourism Statistics Form \(DTA2M\)/ }).click(),
    ])
    const file = `${OUT}/10-q${q}-dta2m.xlsx`
    await download.saveAs(file)
    const ExcelJS = (await import("exceljs")).default
    const wb = new ExcelJS.Workbook()
    await wb.xlsx.readFile(file)
    const months = q === "1" ? ["January", "February", "March"] : ["April", "May", "June"]
    // #41: the whole quarter is the FIRST sheet (Excel opens on it), months follow.
    expect(wb.worksheets.map((w) => w.name)).toEqual([`Q${q} 2026`, ...months.map((m) => `DTA2M ${m} 2026`)])
    const summary = wb.worksheets[0]
    expect(String(summary.getCell(1, 1).value)).toBe("DTA2M LGU QUARTER REPORT")
    expect(String(summary.getCell(5, 2).value)).toBe(`${months[0]} 2026 – ${months[2]} 2026`)
    // Monthly breakdown: the "Total" row's months add up to the quarter total,
    // and each month equals that month sheet's "Total of this Month".
    let quarterTotal = 0, breakdown: number[] = []
    summary.eachRow((row) => {
      const a = String(row.getCell(1).value ?? "")
      if (a === "Total for the Quarter") quarterTotal = Number(row.getCell(17).value) || 0
      if (a === "Total") breakdown = [2, 3, 4, 5].map((c) => Number(row.getCell(c).value) || 0)
    })
    expect(breakdown[3]).toBe(quarterTotal)
    expect(breakdown[0] + breakdown[1] + breakdown[2]).toBe(quarterTotal)
    months.forEach((m, i) => {
      let monthTotal = 0
      wb.getWorksheet(`DTA2M ${m} 2026`)!.eachRow((row) => {
        if (String(row.getCell(1).value) === "Total of this Month") monthTotal = Number(row.getCell(17).value) || 0
      })
      expect(breakdown[i]).toBe(monthTotal)
    })
    console.log(`Q${q}: ${months.map((m, i) => `${m} ${breakdown[i]}`).join(", ")} = ${quarterTotal}`)
  }
})

test("#13 dining details: no public review form, approved reviews only", async ({ page }) => {
  await page.goto(`${BASE}/dining`)
  const first = page.locator('a[href^="/dining/"]').first()
  const href = await first.getAttribute("href")
  await page.goto(`${BASE}${href}`)
  const reviews = page.locator("#reviews")
  await expect(reviews.getByRole("heading", { name: "Visitor Reviews" })).toBeVisible()
  await expect(page.getByText("Write a Review")).toHaveCount(0)
  await expect(page.getByText(/be the first to share/i)).toHaveCount(0)
  await reviews.scrollIntoViewIfNeeded()
  await shot(page, "13-after-dining-reviews")
})

test("#15/#93 outside-city travel guides removed from admin", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  await expect(page.locator("aside nav").getByRole("link", { name: "Travel Guides" })).toHaveCount(0)
  // /admin/travel-guides came back in #163 as per-spot Travel Guides from Naawan Bus Terminal — no outside cities
  await page.goto(`${BASE}/admin/travel-guides`)
  await expect(page.getByText(/Manila|Cagayan de Oro|Iligan|Major City|Origin City/)).toHaveCount(0, { timeout: 60_000 })
})

test("#18 manager can change password and login email (with code)", async ({ page }) => {
  const oldEmail = process.env.E2E_MANAGER_EMAIL
  const devLog = process.env.DEV_LOG
  test.skip(!oldEmail || !devLog, "needs a throwaway manager account and DEV_LOG")
  const { readFileSync } = await import("fs")
  const newEmail = process.env.E2E_MANAGER_NEW_EMAIL!
  const oldPass = process.env.E2E_MANAGER_PASSWORD!
  const newPass = "E2eNewPass2"

  await page.goto(`${BASE}/admin/login`)
  await page.locator("#email").fill(oldEmail!)
  await page.locator("#password").fill(oldPass)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/manager/, { timeout: 60_000 })
  await page.goto(`${BASE}/manager/settings`)

  // Wrong current password is refused
  await page.locator("#currentPassword").fill("not-my-password")
  await page.locator("#newPassword").fill(newPass)
  await page.locator("#confirmPassword").fill(newPass)
  await page.getByRole("button", { name: "Update Password" }).click()
  await expect(page.getByText("Current password is incorrect.")).toBeVisible()
  await shot(page, "18-a-wrong-current-password")

  await page.locator("#currentPassword").fill(oldPass)
  await page.getByRole("button", { name: "Update Password" }).click()
  await expect(page.getByText(/Password updated/)).toBeVisible()
  await shot(page, "18-b-password-updated")

  // Email change: request a code, read it from the dev log, confirm
  await page.locator("#newEmail").fill(newEmail)
  await page.locator("#emailCurrentPassword").fill(newPass)
  await page.getByRole("button", { name: "Send Verification Code" }).click()
  await expect(page.getByText(new RegExp(`We sent a 6-digit code to ${newEmail.replace(/\./g, "\\.")}`))).toBeVisible()
  await page.locator("#emailCode").scrollIntoViewIfNeeded()
  await shot(page, "18-c-code-sent")
  const matches = [...readFileSync(devLog!, "utf8").matchAll(new RegExp(`email-change code for ${newEmail.replace(/\./g, "\\.")}: (\\d{6})`, "g"))]
  const code = matches.at(-1)![1]

  await page.locator("#emailCode").fill(code === "000000" ? "111111" : "000000")
  await page.getByRole("button", { name: "Confirm New Email" }).click()
  await expect(page.getByText("Incorrect code.")).toBeVisible()
  await page.locator("#emailCode").fill(code)
  await page.getByRole("button", { name: "Confirm New Email" }).click()
  await page.waitForURL(/\/admin\/login\?emailChanged=1/, { timeout: 20_000 })
  await expect(page.getByText("Your login email was changed. Sign in with your new email.")).toBeVisible()
  await shot(page, "18-d-signed-out-notice")

  // Old credentials no longer work; new email + new password do
  await page.locator("#email").fill(newEmail)
  await page.locator("#password").fill(newPass)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/manager/, { timeout: 60_000 })
  await page.goto(`${BASE}/manager/settings`)
  await expect(page.getByText(`Current: ${newEmail}`)).toBeVisible()
  await shot(page, "18-e-signed-in-with-new-email")
})

// Writes a clearly-labeled test application + listing; clean up afterwards
// (the evidence run deletes it). Needs E2E_FIXTURES (photo-1.jpg, photo-2.png, permit.pdf).
test("#12 register with photos → admin sees them → approved listing shows them", async ({ page }) => {
  const fx = process.env.E2E_FIXTURES
  test.skip(!fx, "needs E2E_FIXTURES")
  const name = "E2E Test Stay (delete me)"

  await page.goto(`${BASE}/register`)
  await page.getByRole("button", { name: "Accommodation" }).click()
  await page.locator("#name").fill(name)
  await page.locator("#accommodationType").selectOption("Transient House")
  await page.locator("#description").fill("Automated end-to-end test application — safe to delete.")
  await pinOnMap(page) // #329: the map fills in the address
  await page.locator("#applicantName").fill("E2E Tester")
  await page.locator("#applicantEmail").fill("e2e.applicant@lakbaynaawan.test")

  await page.locator("#photoInput").setInputFiles([`${fx}/photo-1.jpg`, `${fx}/photo-2.png`])
  await expect(page.locator('img[alt^="Photo "]')).toHaveCount(2, { timeout: 30_000 })
  await expect(page.getByText("Cover", { exact: true })).toBeVisible()
  // #97: a first-time applicant only uploads — no "Use Existing" option
  await expect(page.getByText("Use Existing Business Permit")).toHaveCount(0)
  await expect(page.getByText(/Your business permit will be reviewed by the Tourism Office/)).toBeVisible()
  await page.getByRole("region", { name: "Business Permit" }).scrollIntoViewIfNeeded()
  await shot(page, "97-a-new-applicant-upload-only")
  await page.locator("#permitInput").setInputFiles(`${fx}/permit.pdf`)
  await expect(page.getByText("permit.pdf")).toBeVisible({ timeout: 30_000 })
  // Rooms listed on the application (v2 §6.2) become the listing's rooms on approval
  await page.getByLabel("Room 1 category").fill("Garden Room")
  await page.getByLabel("Room 1 name").fill("Garden Room 1")
  await page.getByLabel("Room 1 capacity").fill("3")
  await page.getByLabel("Room 1 rate per night").fill("1200")
  await page.getByRole("region", { name: "Business Permit" }).scrollIntoViewIfNeeded()
  await shot(page, "12-a-register-photos-and-permit")

  await page.getByRole("button", { name: "Submit Application" }).click()
  await confirmPanel(page, "Submit Application")
  await expect(page.getByRole("heading", { name: "Application Submitted" })).toBeVisible({ timeout: 30_000 })

  await adminLogin(page)
  await page.goto(`${BASE}/admin/applications`)
  await page.getByRole("row", { name: new RegExp(name.replace(/[()]/g, "\\$&")) }).first().getByRole("link").first().click()
  await expect(page.getByText("Establishment photos (2)")).toBeVisible()
  await expect(page.getByRole("table", { name: "Listed rooms" }).getByText("Garden Room 1")).toBeVisible()
  await page.getByRole("heading", { name: "Photos" }).scrollIntoViewIfNeeded()
  await shot(page, "12-b-admin-review-photos")

  await page.getByRole("button", { name: "Approve Application" }).click()
  await confirmPanel(page, "Approve Application")
  await expect(page.getByText("Application Approved")).toBeVisible({ timeout: 30_000 })

  await page.goto(`${BASE}/accommodations`)
  const card = page.locator(`a[href="/accommodations/e2e-test-stay-delete-me"]`).first()
  await expect(card.locator("img")).toHaveCount(1)
  await shot(page, "12-c-stay-card-cover")
  await page.goto(`${BASE}/accommodations/e2e-test-stay-delete-me`)
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible()
  await expect(page.getByRole("region", { name: "Room Accommodations" }).getByText("Garden Room 1")).toBeVisible()
  await shot(page, "12-d-public-listing-gallery")
})

// Uses a throwaway manager with one hidden listing + an approved and a
// rejected application (created/deleted by the evidence run).
test("#16/#43 My Establishments: compact sections, nested sidebar, statuses, choose a verified permit", async ({ page }) => {
  const email = process.env.E2E_MULTI_MANAGER_EMAIL
  test.skip(!email || !process.env.E2E_FIXTURES, "needs the throwaway multi-establishment manager")
  test.setTimeout(360_000) // opens many manager pages; each can take a while to compile first time on a dev server
  await page.goto(`${BASE}/admin/login`)
  await page.locator("#email").fill(email!)
  await page.locator("#password").fill(process.env.E2E_MULTI_MANAGER_PASSWORD!)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/manager/, { timeout: 60_000 })
  // #127: Dashboard opens the Manager Dashboard (no redirect) for a manager with more than one establishment
  await page.locator("aside nav").getByRole("link", { name: "Dashboard" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Welcome, Manager E2E!" })).toBeVisible({ timeout: 60_000 })
  await expect(page).toHaveURL(/\/manager$/)
  await expect(page.getByText(/Here's an overview of your establishment/)).toBeVisible()
  await expect(page.getByRole("region", { name: "Your establishments" }).getByRole("link", { name: /Seaside Test Inn/ })).toBeVisible()
  for (const t of ["Average Rating", "Negative Feedback", "Feedback Sentiment", "Recent Feedback", "Recent Visitors"]) await expect(page.getByRole("region", { name: t, exact: true })).toBeVisible()
  await page.waitForTimeout(1000)
  await expect(page).toHaveURL(/\/manager$/) // still here, not My Establishments
  await shot(page, "127-a-manager-dashboard", true)

  const nav = page.locator("aside nav")
  await nav.getByRole("link", { name: "My Establishments" }).click()
  await expect(page.getByRole("heading", { name: "My Establishments", level: 1 })).toBeVisible({ timeout: 60_000 })
  // Nested sidebar sub-items, no counts beside categories
  // #95: the sidebar lists only the types this manager has (an accommodation), no counts
  await openGroup(nav, "My Establishments")
  await expect(nav.getByRole("link", { name: "Accommodations", exact: true })).toBeVisible()
  for (const t of ["Tourist Spots", "Dining Establishments"]) await expect(nav.getByRole("link", { name: t, exact: true })).toHaveCount(0)
  await expect(page.getByText(/\(\d+\)/)).toHaveCount(0)
  // Approved (hidden) listing with Manage; rejected application with reason + View Application only
  const acc = page.getByRole("region", { name: "Accommodations" })
  await expect(acc.getByText("Approved · Hidden")).toBeVisible()
  await expect(acc.getByRole("link", { name: "Manage" })).toBeVisible()
  const spots = page.getByRole("region", { name: "Tourist Spots" })
  await expect(spots.getByText("Rejected")).toBeVisible()
  await expect(spots.getByText(/Business permit is expired/)).toBeVisible()
  await expect(spots.getByRole("link", { name: "View Application" })).toBeVisible()
  await expect(spots.getByRole("link", { name: "Manage" })).toHaveCount(0)
  await shot(page, "43-a-my-establishments", true)

  // #95: the sub-item opens the management page directly — no repeated listing, no Add Establishment there
  await nav.getByRole("link", { name: "Accommodations", exact: true }).click()
  await expect(page).toHaveURL(/\/manager\/accommodations$/, { timeout: 60_000 })
  await expect(page.getByRole("tab", { name: /Overview/ })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("button", { name: /Add Establishment/ })).toHaveCount(0)
  await expect(nav.getByRole("link", { name: "Accommodations", exact: true })).toHaveAttribute("aria-current", "page")
  await shot(page, "43-b-filtered-accommodations")
  await page.goto(`${BASE}/manager/establishments/accommodations`) // old link redirects
  await expect(page).toHaveURL(/\/manager\/accommodations$/, { timeout: 60_000 })
  await page.goto(`${BASE}/manager/establishments`)

  // + Add Establishment ▾ → Dining → form preselected, choose from verified permits
  await page.getByRole("button", { name: /Add Establishment/ }).click()
  await expect(page.getByRole("menuitem", { name: "Tourist Spot" })).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "43-c-add-establishment-menu")
  await page.getByRole("menuitem", { name: "Dining Establishment" }).click()
  await page.waitForURL(/type=dining/, { timeout: 120_000 })
  await expect(page.getByRole("heading", { name: "Menu Photos" })).toBeVisible({ timeout: 60_000 })
  // #96: Auto-Fill the shared details from an existing establishment, then edit what differs
  const reuse = page.getByRole("region", { name: "Use Existing Establishment Information" })
  await expect(reuse.getByLabel("Existing establishment")).toHaveValue(/.+/)
  await expect(reuse.getByLabel("Existing establishment").locator("option", { hasText: "Seaside Test Inn" })).toHaveText(/\(Accommodation\)$/)
  await reuse.scrollIntoViewIfNeeded()
  await shot(page, "96-a-use-existing")
  await reuse.getByRole("button", { name: "Auto-Fill" }).click()
  await expect(reuse.getByRole("status")).toContainText("Filled from Seaside Test Inn")
  await expect(page.locator("#name")).toHaveValue(/^Seaside Test Inn/)
  await expect(page.locator("#address")).toHaveValue("Brgy. Poblacion, Naawan")
  await expect(page.locator("#barangay")).toHaveValue("Poblacion")
  await expect(page.locator("#contactPhone")).toHaveValue("0917 555 0143")
  await expect(page.locator("#facebookUrl")).toHaveValue("https://facebook.com/seaside-test-inn-e2e")
  await expect(page.locator(".leaflet-marker-icon")).toHaveCount(1)
  await shot(page, "96-b-auto-filled", true)
  // Everything stays editable; only the dining-specific fields are left
  await page.locator("#name").fill("Harbor Test Grill (E2E delete me)")
  await page.locator("#description").fill("Automated e2e test application — safe to delete.")
  await page.locator("#photoInput").setInputFiles(`${process.env.E2E_FIXTURES}/photo-1.jpg`)
  await expect(page.locator('img[alt="Photo 1"]')).toBeVisible({ timeout: 30_000 })
  // #97: an existing manager can use a verified permit or upload a different one
  const permitOptions = page.getByRole("radiogroup", { name: "Business permit option" })
  await expect(permitOptions.getByRole("radio")).toHaveCount(2)
  await expect(permitOptions.getByText("Use Existing Business Permit")).toBeVisible()
  await expect(permitOptions.getByText("Upload Different Business Permit")).toBeVisible()
  await expect(permitOptions.getByText(/verified and approved by the Tourism Office/)).toBeVisible()
  const permitSelect = page.locator("#verifiedPermit")
  await expect(permitSelect.locator("option")).toHaveCount(2)
  const secondPermit = await permitSelect.locator("option", { hasText: "Second Permit Cafe" }).getAttribute("value")
  await permitSelect.selectOption(secondPermit!)
  await page.getByRole("region", { name: "Business Permit" }).scrollIntoViewIfNeeded()
  await shot(page, "43-d-choose-verified-permit")
  await page.getByRole("button", { name: "Submit Application" }).click()
  await confirmPanel(page, "Submit Application")
  await expect(page.getByRole("heading", { name: "Submitted for Approval" })).toBeVisible({ timeout: 30_000 })
  await page.getByRole("button", { name: "Back to My Establishments" }).click()
  const dining = page.getByRole("region", { name: "Dining Establishments" })
  await expect(dining.getByText("Pending Approval")).toBeVisible()
  await expect(dining.getByRole("link", { name: "View Application" })).toBeVisible()
  await dining.scrollIntoViewIfNeeded()
  await shot(page, "43-e-pending-application")
})

test("#14 dining reviews only through the establishment's QR code", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "writes a test review — evidence runs only")
  const comment = "Great kinilaw and quick service. (E2E delete me)"
  await adminLogin(page)
  await page.goto(`${BASE}/admin/dining`)
  await page.getByRole("row", { name: /BARNS & BREWS/ }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  await page.waitForURL(/\/admin\/dining\/[^/]+\/edit/)
  const card = page.getByRole("region", { name: "Feedback QR Code" }) // #325
  await expect(card.getByRole("img", { name: /Review QR code for/ })).toBeVisible()
  const reviewUrl = (await card.getByRole("link", { name: "Preview" }).getAttribute("href"))!.trim() // #300
  expect(reviewUrl).toMatch(/\/dining\/review\/[0-9a-f]{32}$/)
  const download = await page.request.get(await card.getByRole("link", { name: "Download", exact: true }).getAttribute("href").then((h) => `${BASE}${h}`))
  expect(download.headers()["content-type"]).toBe("image/png")
  await card.scrollIntoViewIfNeeded()
  await shot(page, "14-a-admin-review-qr")

  // A guest who scanned the QR code
  await page.goto(reviewUrl.replace(/^https?:\/\/[^/]+/, BASE))
  // Scoped to <main>: a cold dev compile can briefly leave a second copy of the page outside it.
  const main = page.locator("#main-content")
  await expect(main.getByText("Verified visit")).toBeVisible()
  await main.getByRole("button", { name: "Rate 5 out of 5 stars" }).click()
  await main.locator("#comment").fill(comment)
  await main.locator("#visitorName").fill("E2E Guest")
  await shot(page, "14-b-qr-review-page")
  await main.getByRole("button", { name: /Submit/ }).click()
  await expect(page.getByRole("heading", { name: "Review Submitted Successfully!" })).toBeVisible()
  await shot(page, "14-c-review-submitted")

  // A made-up link doesn't work
  // (the public layout streams, so notFound() renders the 404 page with status 200)
  await page.goto(`${BASE}/dining/review/${"0".repeat(32)}`)
  await expect(page.getByText("Page Not Found")).toBeVisible()
  await expect(page.locator("#comment")).toHaveCount(0)

  // #165: the review waits for its establishment's manager; it isn't public until approved
  // (admins no longer get review notifications or manage reviews; #165 tests the manager's Approve)
  const slug = (await page.request.get(reviewUrl.replace(/^https?:\/\/[^/]+/, BASE)).then((r) => r.text())).match(/href="\/dining\/([^"]+)"/)![1]
  await page.goto(`${BASE}/dining/${slug}#reviews`)
  await expect(page.getByText(comment)).toHaveCount(0)
  await page.goto(`${BASE}/admin/notifications`)
  await expect(page.locator("[data-notification]").filter({ hasText: "E2E Guest left a 5-star review" })).toHaveCount(0)
})

// Creates and then deletes a throwaway activity through the UI.
// #19's category-based Things to Do pages were replaced by #246 (managers' own activities with Admin approval; see #246)

// #20's category-based Things to Do pages were replaced by #246 (managers' own activities with Admin approval; see #246)

test("#21 public Things to Do: on each tourist spot, each opens its details", async ({ page }) => {
  await page.goto(`${BASE}/destinations/${TTD_SPOT.slug}`)
  await expect(page.getByRole("heading", { name: "Things to Do" })).toBeVisible({ timeout: 60_000 }) // #161 (was Activities Offered)
  await page.getByRole("heading", { name: "Things to Do" }).scrollIntoViewIfNeeded()
  await shot(page, "21-c-destination-things-to-do")
  // #246: each card opens its own page under the tourist spot (no categories)
  await page.locator('a[href*="/things-to-do/"]').first().click()
  await expect(page).toHaveURL(new RegExp(`/destinations/${TTD_SPOT.slug}/things-to-do/[^/]+$`), { timeout: 60_000 })
})
// #47's category-based Things to Do pages were replaced by #246 (managers' own activities with Admin approval; see #246)

// #45's Activities directory was removed by #161 (see #161)
test("#54 Destinations page: hero with search, category chips, sort, grid/list, clickable cards", async ({ page }) => {
  await page.goto(`${BASE}/destinations`)
  const hero = page.getByRole("region", { name: "Explore Naawan's Tourist Spots" })
  await expect(hero.getByText("Discover · Explore · Experience")).toBeVisible()
  await expect(hero.getByRole("searchbox", { name: "Search destinations" }).or(hero.getByLabel("Search destinations"))).toBeVisible()
  await expect(hero.getByLabel("Minimum rating")).toBeVisible()
  const chips = page.getByRole("navigation", { name: "Destination categories" })
  await expect(chips.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByText(/\d+ tourist spots? across Naawan/)).toBeVisible()
  const cards = page.getByRole("article")
  await expect(cards.first().getByRole("link")).toHaveCount(1) // the whole card is the link (v4 §2)
  const total = await cards.count()
  await imagesLoaded(page)
  await shot(page, "54-a-destinations")

  // Category chip filters, search works from the hero
  await chips.getByRole("button").nth(1).click()
  await expect(page).toHaveURL(/categoryId=/)
  await expect(chips.getByRole("button").nth(1)).toHaveAttribute("aria-pressed", "true")
  await page.goto(`${BASE}/destinations`)
  await page.getByLabel("Search destinations").fill("BEAT")
  await page.getByRole("button", { name: "Search", exact: true }).click()
  await expect(page).toHaveURL(/search=BEAT/)
  await expect(page.getByRole("article", { name: "BEAT Naawan Resort" })).toBeVisible()
  await page.goto(`${BASE}/destinations`)
  await page.getByLabel("Sort by").selectOption("rating")
  await expect(page).toHaveURL(/sort=rating/)
  await page.getByRole("link", { name: "List view" }).click()
  await expect(page).toHaveURL(/view=list/)
  await expect(page.getByRole("article")).toHaveCount(total) // every record, no pagination
  await imagesLoaded(page)
  await shot(page, "54-b-list-view")
  await page.getByRole("article").first().click()
  await expect(page).toHaveURL(/\/destinations\/[a-z0-9-]+$/, { timeout: 60_000 })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/destinations`)
  await imagesLoaded(page)
  await shot(page, "54-c-mobile")
})

test("#90 Destinations, Dining and Stay heroes: script title with green underline, text-only filter chips", async ({ page }) => {
  const pages = [
    { url: "/destinations", region: "Explore Naawan's Tourist Spots", script: "Tourist Spots", nav: "Destination categories", shot: "90-a-destinations" },
    { url: "/dining", region: "Dining in Naawan", script: "Naawan", nav: "Cuisine and dietary filters", shot: "90-b-dining" },
    { url: "/accommodations", region: "Where to Stay in Naawan", script: "Naawan", nav: "Accommodation types", shot: "90-c-stay" },
  ]
  for (const p of pages) {
    await page.goto(`${BASE}${p.url}`)
    const heading = page.getByRole("region", { name: p.region }).getByRole("heading", { level: 1 })
    await expect(heading).toBeVisible({ timeout: 60_000 })
    // The HD Naawan Town Hall photo is the cover (v3 §2.2–2.4)
    await expect(page.getByRole("region", { name: p.region }).locator('img[src*="naawan-town-hall"]')).toHaveCount(1)
    const script = heading.locator("span", { hasText: p.script })
    await expect(script).toBeVisible()
    await expect(script.locator("svg")).toHaveCount(1) // the green underline
    // Chips are text only (v3 §2.2–2.4)
    await expect(page.getByRole("navigation", { name: p.nav }).locator("svg")).toHaveCount(0)
    await imagesLoaded(page)
    await shot(page, p.shot)
  }
  await expect(page.getByText("Local Flavors · Good Food · Better Moments")).toHaveCount(0) // stay page
  await page.goto(`${BASE}/dining`)
  await expect(page.getByText("Local Flavors · Good Food · Better Moments")).toBeVisible()
})

test("#55 Dining page: hero search with price/barangay, meal and cuisine chips, cards with Map/Facebook/Call", async ({ page }) => {
  await page.goto(`${BASE}/dining`)
  const hero = page.getByRole("region", { name: "Dining in Naawan" })
  await expect(hero.getByText("Local Flavors · Good Food · Better Moments")).toBeVisible({ timeout: 60_000 })
  await expect(hero.getByLabel("Search dining places")).toBeVisible()
  await expect(hero.getByLabel("Price range")).toBeVisible()
  await expect(hero.getByLabel("Barangay")).toBeVisible()
  const chips = page.getByRole("navigation", { name: "Cuisine and dietary filters" })
  await expect(chips.getByRole("link", { name: "All", exact: true })).toBeVisible()
  // #281: meal types only in the Meal Type dropdown
  for (const c of ["Breakfast", "Lunch", "Dinner"]) await expect(chips.getByRole("link", { name: c, exact: true })).toHaveCount(0)
  await expect(page.getByText(/\d+ dining establishments? in Naawan/)).toBeVisible()
  const card = page.getByRole("article").first()
  await expect(card.getByText(/per person/)).toBeVisible()
  // The contact actions are kept (v2 §9.2)
  await expect(page.getByRole("link", { name: "View on Map" }).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "Facebook Page" }).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "Call" }).first()).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "55-a-dining")

  await page.getByLabel("Meal type").selectOption("BREAKFAST")
  await expect(page).toHaveURL(/meal=BREAKFAST/)
  await page.getByLabel("Price range").selectOption("300")
  await expect(page).toHaveURL(/maxPrice=300/)
  await expect(page.getByLabel("Meal type")).toHaveValue("BREAKFAST")
  await expect(page).toHaveURL(/meal=BREAKFAST/)
  await page.getByLabel("Sort by").selectOption("rating")
  await expect(page).toHaveURL(/sort=rating/)
  await page.getByRole("link", { name: "List view" }).click()
  await expect(page).toHaveURL(/view=list/)
  await imagesLoaded(page)
  await shot(page, "55-b-filtered-list")

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/dining`)
  await imagesLoaded(page)
  await shot(page, "55-c-mobile")
})

test("#133/#139 Back to Itinerary Options in the builder; Activities in the home quick navigation", async ({ page }) => {
  // #139
  await page.goto(`${BASE}/`)
  // The home quick links were removed (#244); Events is in the main navigation
  const quick = page.getByRole("navigation", { name: "Main navigation" })
  await expect(page.getByRole("navigation", { name: "Quick navigation" })).toHaveCount(0)
  await quick.getByRole("link", { name: "Events" }).click()
  await expect(page).toHaveURL(/\/events$/, { timeout: 60_000 })

  // #133 (now #162): Back in the planner pop-up returns to the two planning methods
  await openPlanner(page, "Choose My Tourist Spots")
  await page.getByRole("dialog").getByRole("button", { name: "Back" }).click()
  await expect(page.getByRole("dialog").getByRole("article", { name: "Ready-Made Itinerary" }).getByRole("button", { name: /Continue/ })).toBeVisible()
})

test("#138 Admin Users: establishment type and all assigned establishments, filters, no Add User", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin/users`)
  const table = page.getByRole("table")
  await expect(table.getByRole("columnheader")).toHaveText(["User", "Role", "Establishment Type", "Assigned Establishment(s)", "Status", "Joined", "Actions"], { timeout: 60_000 })
  await expect(page.getByText("Assigned Spot", { exact: true })).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Add User/i })).toHaveCount(0)
  await expect(page.getByRole("link", { name: /Add User/i })).toHaveCount(0)
  await expect(page.getByRole("tab")).toHaveCount(0) // no All Establishments | Tourist Spots | … navigation
  await expect(table.locator("svg")).toHaveCount(0) // no avatars, pins or icon buttons (Delete became Activate/Deactivate text buttons in #166)
  await shot(page, "138-a-users-page", true)

  const row = (email: string) => table.getByRole("row").filter({ hasText: email })
  // Dining and Accommodation managers show their establishments, not "—"
  await page.getByRole("textbox", { name: "Search" }).fill("Kaffé Posteca")
  await expect(row("manager.kaffposteca@lakbaynaawan.ph")).toContainText("Dining", { timeout: 30_000 })
  await expect(row("manager.kaffposteca@lakbaynaawan.ph").getByRole("listitem")).toHaveText(["Kaffé Posteca"])
  await page.getByRole("textbox", { name: "Search" }).fill("rosewood")
  await expect(row("manager.rosewood@lakbaynaawan.ph").getByRole("listitem")).toHaveText(["Rosewood"], { timeout: 30_000 })
  // FRATEOS Naawan and La Concepcion Beach Resort appear with their managers; multi-type managers list every establishment
  await page.getByRole("textbox", { name: "Search" }).fill("bolyok")
  await expect(row("manager.bolyokspring@lakbaynaawan.ph").getByRole("listitem")).toHaveText(["Bolyok Spring", "FRATEOS Naawan"], { timeout: 30_000 })
  await expect(row("manager.bolyokspring@lakbaynaawan.ph")).toContainText("Tourist SpotDining")
  await page.getByRole("textbox", { name: "Search" }).fill("manager.redgs")
  await expect(row("manager.redgsgreenvillage@lakbaynaawan.ph").getByRole("listitem")).toHaveText(["REDGS Green Village Camping Site & Wellness Hub", "La Concepcion Beach Resort"], { timeout: 30_000 })
  await shot(page, "138-b-multiple-establishments")
  await page.getByRole("textbox", { name: "Search" }).fill("laconcepcion")
  await expect(row("manager.laconcepcionbeachresort@lakbaynaawan.ph").getByRole("listitem")).toHaveText(["La Concepcion Beach Resort"], { timeout: 30_000 })

  // Establishment Type filter, alone and combined with search
  await page.goto(`${BASE}/admin/users`)
  await page.getByRole("combobox", { name: "Establishment Type" }).click()
  await page.getByRole("option", { name: "Dining" }).click()
  await expect(page).toHaveURL(/type=DINING/)
  await expect(table.getByRole("row").filter({ hasText: "FRATEOS Naawan" })).toHaveCount(1)
  await expect(table.getByRole("row").filter({ hasText: "admin@lakbaynaawan.ph" })).toHaveCount(0)
  for (const r of await table.locator("tbody tr").all()) await expect(r).toContainText("Dining")
  await shot(page, "138-c-filter-dining")
  await page.getByRole("textbox", { name: "Search" }).fill("cafe")
  await expect(page).toHaveURL(/search=cafe/)
  await expect(table.locator("tbody tr")).toHaveCount(3) // The Barn, BARNS & BREWS and Yubi Yuba Cafe managers
  await page.goto(`${BASE}/admin/users?type=ACCOMMODATION`)
  await expect(table.locator("tbody tr").first()).toBeVisible()
  for (const r of await table.locator("tbody tr").all()) await expect(r).toContainText("Accommodation")
  await expect(table.getByRole("row").filter({ hasText: "manager.thebarncafe@lakbaynaawan.ph" })).toHaveCount(0)

  // Role and Status filters offer only the listed options
  await page.getByRole("combobox", { name: "Role" }).click()
  await expect(page.getByRole("option")).toHaveText(["All Roles", "Admin", "Manager"])
  await page.keyboard.press("Escape")
  await page.getByRole("combobox", { name: "Status" }).click()
  await expect(page.getByRole("option")).toHaveText(["All Statuses", "Active", "Inactive"])
  await page.getByRole("option", { name: "Inactive" }).click()
  await expect(page).toHaveURL(/status=INACTIVE/)
  await expect(page.getByText("No users found")).toBeVisible()
})

// #137's category-based Things to Do pages were replaced by #246 (managers' own activities with Admin approval; see #246)

test("#136 Notifications: stale ones removed, no duplicates, specific links, unread badge and state, per-user", async ({ page }) => {
  test.skip(!process.env.E2E_NOTIF_FIXTURE, "needs tests/e2e/support/fixture136.ts create (SMTP_HOST= to skip email)")
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const bell = page.locator("header").getByRole("button", { name: /unread notifications|^Notifications$/ })
  await expect(bell.getByTestId("unread-badge")).toBeVisible({ timeout: 60_000 })
  await shot(page, "136-a-bell-badge")

  // The bell opens its dropdown (#282); the full list is View Previous Notifications
  await bell.click()
  await page.getByRole("link", { name: "View Previous Notifications" }).click()
  await expect(page).toHaveURL(/\/admin\/notifications$/)
  const list = page.locator("[data-notification]")
  // The bell counts exactly the unread ones listed — the stale one isn't counted (other tests in a full run may add their own)
  await expect(list.first()).toBeVisible({ timeout: 60_000 })
  const unread = await list.locator("xpath=self::*[@data-notification='unread']").count()
  expect(unread).toBeGreaterThanOrEqual(1)
  await expect(bell).toHaveAccessibleName(`${unread} unread notifications`)
  await expect(bell.getByTestId("unread-badge")).toHaveText(String(unread))
  // Deleted applications' notifications are gone; the review notification is stored once, newest first
  // The fixture's notification points at an application that no longer exists, so it's gone
  // (#12's "E2E Test Stay" application still exists during a full run, so its notification rightly stays)
  await expect(page.getByText("E2E Stale Stay")).toHaveCount(0)
  const review = list.filter({ hasText: "E2E Reviewer: the boulevard lights are lovely." })
  await expect(review).toHaveCount(1)
  await expect(review).toHaveAttribute("data-notification", "unread")
  await expect(review).toHaveClass(/bg-emerald-50/)
  await expect(list.filter({ hasText: "New Accommodation Review Received" }).first()).toBeVisible() // other types stay listed
  await expect(list.locator("xpath=self::*[@data-notification='read']").first()).toHaveClass(/bg-white/)
  await shot(page, "136-b-admin-list")

  // Opens that exact review, marks it read, and the bell updates
  await review.getByRole("link").click()
  await expect(page).toHaveURL(/\/admin\/tourism-feedback\?highlight=/, { timeout: 60_000 }) // #165
  await expect(page.locator('[aria-current="true"][id^="tf-"]')).toHaveCount(1)
  if (unread === 1) {
    await expect(bell).toHaveAccessibleName("Notifications", { timeout: 15_000 })
    await expect(bell.getByTestId("unread-badge")).toHaveCount(0)
  } else await expect(bell).toHaveAccessibleName(`${unread - 1} unread notifications`, { timeout: 15_000 })
  await shot(page, "136-c-opened-review")
  await page.goto(`${BASE}/admin/notifications`)
  await expect(list.filter({ hasText: "E2E Reviewer: the boulevard lights are lovely." })).toHaveAttribute("data-notification", "read")

  // Manager: only their own notifications; the rejection opens their application
  await page.context().clearCookies()
  await page.goto(`${BASE}/admin/login`)
  await page.locator("#email").fill("e2e.notif.manager@lakbaynaawan.test")
  await page.locator("#password").fill("E2eNotifPass1")
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/manager/, { timeout: 60_000 })
  await expect(bell).toHaveAccessibleName("1 unread notifications", { timeout: 60_000 })
  await bell.click()
  await page.getByRole("link", { name: "View Previous Notifications" }).click()
  await expect(page).toHaveURL(/\/manager\/notifications$/, { timeout: 60_000 })
  await expect(list).toHaveCount(1)
  await expect(page.getByText("E2E Reviewer")).toHaveCount(0)
  const rejected = list.filter({ hasText: "Application Rejected" })
  await expect(rejected).toContainText("The business permit photo is unreadable.")
  await shot(page, "136-d-manager-list")
  await rejected.getByRole("link").click()
  await expect(page).toHaveURL(/\/manager\/establishments\/applications\/[^/]+$/, { timeout: 60_000 })
  await expect(page.getByText("Harbor Test Cafe (e2e 136)").first()).toBeVisible()
  await expect(bell).toHaveAccessibleName("Notifications", { timeout: 15_000 })
  await shot(page, "136-e-manager-opened-application")
})

test("#98 Dining Details: operating hours and average wait time shown from the manager's values", async ({ page }) => {
  // Yubi Yuba: 10:00–21:00, 20 min. BARNS & BREWS: its manager has since added hours (8:30–20:00), 15 min
  await page.goto(`${BASE}/dining/yubi-yuba-cafe`)
  await expect(page.getByLabel("Operating hours")).toContainText("10:00 AM – 9:00 PM", { timeout: 60_000 })
  await expect(page.getByLabel("Average wait time")).toContainText("~20 minutes")
  await page.getByLabel("Operating hours").scrollIntoViewIfNeeded()
  await shot(page, "98-a-hours-and-wait")
  await page.goto(`${BASE}/dining/barns-brews-cafe`)
  await expect(page.getByLabel("Average wait time")).toContainText("~15 minutes", { timeout: 60_000 })
  await expect(page.getByLabel("Operating hours")).toContainText("8:30 AM – 8:00 PM")
  await expect(page.getByText("— –")).toHaveCount(0) // never a placeholder for a missing value
  await shot(page, "98-b-barns-brews")
})

test("#94 Naawan map boundary includes Linangkayan", async ({ page }) => {
  await page.goto(`${BASE}/register`)
  await page.getByLabel("Search location on map").fill("Linangkayan")
  await page.getByLabel("Search location on map").press("Enter")
  await expect(page.locator("#barangay")).toHaveValue("Linangkayan", { timeout: 30_000 })
  await expect(page.getByText(/outside Naawan/)).toHaveCount(0)
  const map = page.locator(".leaflet-container").first()
  await map.scrollIntoViewIfNeeded()
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  await page.waitForTimeout(800)
  await shot(page, "94-a-linangkayan-pinned")
})

test("#88 confirmation panel: Cancel changes nothing; unsaved form changes ask before leaving", async ({ page }) => {
  await adminLogin(page)
  // (#246 removed the Things to Do category table this test used to deactivate from)
  await page.goto(`${BASE}/admin/transport-routes/new`)
  await page.locator("main input[type=number]").first().fill("99")
  await page.getByRole("button", { name: "Cancel" }).click()
  await expect(page.getByRole("dialog").getByText("Discard your changes?")).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "88-c-discard-changes")
  await page.getByRole("dialog").getByRole("button", { name: "Keep Editing" }).click()
  await expect(page).toHaveURL(/\/admin\/transport-routes\/new$/)
})

test("#91 uniform detail pages: cover carousel is the gallery, text-only section tabs", async ({ page }) => {
  await page.goto(`${BASE}/dining`)
  const diningHref = await page.getByRole("article").first().locator('a[href^="/dining/"]').first().getAttribute("href")
  const pages = [
    { url: "/destinations/beat-naawan-resort", name: "BEAT Naawan Resort", back: "Back to Destinations", tabs: "Destination sections", shot: "91-a-tourist-spot" },
    { url: diningHref!, name: null, back: "Back to Dining", tabs: "Dining sections", shot: "91-b-dining" },
    { url: "/accommodations/beat-naawan-resort", name: "BEAT Naawan Resort", back: "Back to Accommodations", tabs: "Accommodation sections", shot: "91-c-stay" },
  ]
  for (const p of pages) {
    await page.goto(`${BASE}${p.url}`)
    const cover = page.getByRole("region", { name: p.name ? `${p.name} cover` : /cover$/ })
    await expect(cover.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 })
    await expect(cover.getByRole("link", { name: p.back })).toBeVisible()
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0)
    // Separate gallery sections are gone
    for (const g of ["More Photos", "More photos", "Photos"]) await expect(page.getByRole("region", { name: g, exact: true })).toHaveCount(0)
    // Text-only tabs, first one active
    const tabs = page.getByRole("navigation", { name: p.tabs })
    await expect(tabs.getByRole("link").first()).toHaveAttribute("aria-current", "true")
    await expect(tabs.locator("svg")).toHaveCount(0)

    const counter = cover.getByLabel("Photo position")
    if (await counter.count()) {
      const total = (await counter.textContent())!.split("/")[1].trim()
      await expect(counter).toHaveText(`1 / ${total}`)
      await expect(cover.getByRole("list", { name: "Photos" }).getByRole("button").first()).toHaveAttribute("aria-current", "true")
      await cover.getByRole("button", { name: "Next photo" }).click()
      await expect(counter).toHaveText(`2 / ${total}`)
      await expect(cover.getByRole("button", { name: "Show photo 2" })).toHaveAttribute("aria-current", "true")
      await cover.getByRole("button", { name: "Previous photo" }).click()
      await expect(counter).toHaveText(`1 / ${total}`)
      if (Number(total) > 4) await expect(cover.getByRole("button", { name: `View all ${total} photos` })).toBeVisible()
    }
    await imagesLoaded(page)
    await shot(page, p.shot)
  }

  // Click the cover to open it full screen; Escape closes it
  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  const cover = page.getByRole("region", { name: "BEAT Naawan Resort cover" })
  await cover.getByRole("button", { name: "Open photo full screen" }).click()
  const viewer = page.getByRole("dialog", { name: "Photo viewer" }) // #313
  await expect(viewer).toBeVisible()
  await expect(viewer.getByText(/^1 \/ \d+$/)).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "91-e-full-screen")
  await page.keyboard.press("Escape")
  await expect(viewer).toHaveCount(0)
  // A tab jumps to its section and becomes active
  const tabs = page.getByRole("navigation", { name: "Destination sections" })
  await tabs.getByRole("link", { name: "Amenities" }).click()
  await expect(tabs.getByRole("link", { name: "Amenities" })).toHaveAttribute("aria-current", "true")
  await expect(page).toHaveURL(/#amenities$/)
})

test("#100 Visitor Check-In: Visit Type (Tourist Spot / Accommodation / Both), one Visitor Records page", async ({ page }) => {
  const email = process.env.E2E_STAY_MANAGER_EMAIL
  test.skip(!email || !process.env.E2E_FIXTURES, "writes test check-ins — evidence runs only")
  const fill = async (name: string, size: number) => {
    await page.locator("#visitorName").fill(name)
    await page.locator("#groupSize").fill(String(size))
    await page.locator("#maleCount").fill("1")
    await page.locator("#femaleCount").fill(String(size - 1))
    await page.locator("#residence").fill("Cagayan de Oro City")
    await pickProvince(page)
  }

  // C: BEAT Naawan Resort is a tourist spot and an accommodation → ask first; "Both" is one record
  await page.goto(`${BASE}/visit/beat-naawan-resort`)
  const choice = page.getByRole("radiogroup", { name: "Visit type" })
  await expect(page.getByRole("heading", { name: "Where are you checking in?" })).toBeVisible({ timeout: 60_000 })
  for (const t of ["Tourist Spot Visit", "Accommodation Stay", "Both"]) await expect(choice.getByRole("radio", { name: new RegExp(`^${t}`) })).toBeVisible()
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled()
  await choice.getByRole("radio", { name: /^Both/ }).click()
  await expect(choice.getByRole("radio", { name: /^Both/ })).toHaveAttribute("aria-checked", "true")
  await page.waitForFunction(() => document.getAnimations().every((x) => x.playState !== "running"))
  await page.waitForTimeout(300) // colour transitions finish
  await shot(page, "100-a-choose-visit-type")
  await page.getByRole("button", { name: "Next", exact: true }).click()
  await expect(page.getByText("Visit type: Both")).toBeVisible()
  await fill("Both Group (E2E delete me)", 3)
  await shot(page, "100-b-form-both", true)
  await page.getByRole("button", { name: /Submit Check-in/ }).click()
  await expect(page.getByRole("heading", { name: "Check-In Successful!" })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText(/recorded as Both/)).toBeVisible()
  await shot(page, "100-c-success-both")

  // B: an accommodation on its own opens the form directly (Visit Type: Accommodation)
  await page.goto(`${BASE}/visit/narra`)
  await expect(page.getByText("(Accommodation)")).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("radiogroup", { name: "Visit type" })).toHaveCount(0)
  await expect(page.getByText("Purpose of Stay")).toBeVisible()
  await fill("Stay Group (E2E delete me)", 2)
  await shot(page, "100-d-accommodation-only", true)
  await page.getByRole("button", { name: /Submit Check-in/ }).click()
  await expect(page.getByText(/recorded as Accommodation/)).toBeVisible({ timeout: 30_000 })
  // Dining never has a check-in
  await page.goto(`${BASE}/dining`)
  const diningSlug = (await page.getByRole("article").first().locator('a[href^="/dining/"]').first().getAttribute("href"))!.split("/").pop()
  await page.goto(`${BASE}/visit/${diningSlug}`)
  await expect(page.getByText("Page Not Found")).toBeVisible()

  // One Visitor Records page: All Establishments, All Visit Types, Visit Type column
  await adminLogin(page)
  await page.goto(`${BASE}/admin/visitors`)
  await expect(page.getByLabel("Establishment").locator("option").first()).toHaveText("All Establishments")
  await expect(page.getByLabel("Establishment").locator("option", { hasText: "Narra (Accommodation)" })).toHaveCount(1)
  await expect(page.getByLabel("Visit type").locator("option")).toHaveText(["All Visit Types", "Tourist Spot", "Accommodation", "Both"])
  for (const c of ["Tourist Spot Visitors", "Accommodation Visitors", "Both Services", "Headcount"]) await expect(page.getByText(c, { exact: true })).toBeVisible()
  await expect(page.getByRole("columnheader", { name: "Visit Type" })).toBeVisible()
  const both = page.getByRole("row", { name: /Both Group \(E2E delete me\)/ })
  await expect(both.getByText("Both", { exact: true })).toBeVisible()
  await expect(both.getByText("BEAT Naawan Resort")).toBeVisible()
  await expect(page.getByRole("row", { name: /Stay Group \(E2E delete me\)/ }).getByText("Accommodation", { exact: true })).toBeVisible()
  await shot(page, "100-e-admin-records")
  await page.getByLabel("Visit type").selectOption("BOTH")
  await expect(page).toHaveURL(/visitType=BOTH/)
  await expect(page.getByRole("row", { name: /Stay Group \(E2E delete me\)/ })).toHaveCount(0)
  await expect(page.getByRole("row", { name: /Both Group \(E2E delete me\)/ })).toBeVisible()
  await page.getByRole("link", { name: "QR", exact: true }).click()
  await expect(page).toHaveURL(/source=QR/)
  await expect(page).toHaveURL(/visitType=BOTH/)
  await shot(page, "100-f-admin-filter-both-qr")

  // Manual entry uses the same logic: an accommodation-only place records Accommodation
  await page.context().clearCookies()
  await page.goto(`${BASE}/admin/login`)
  await page.locator("#email").fill(email!)
  await page.locator("#password").fill(process.env.E2E_STAY_MANAGER_PASSWORD!)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/manager/, { timeout: 60_000 })
  await page.goto(`${BASE}/manager/visitors`)
  await page.getByRole("button", { name: "Manual Log" }).click()
  const dialog = page.getByRole("dialog")
  // This manager also has the review tests' inn (fixture 24), so the dialog asks which place
  await dialog.getByLabel("Establishment").selectOption({ label: "Harbor Test Inn (E2E delete me)" })
  await expect(dialog.getByRole("radiogroup", { name: "Visit type" })).toHaveCount(0)
  await dialog.locator('input[name="visitorName"]').fill("Walk-in Guests (E2E delete me)")
  await dialog.locator('input[name="residence"]').fill("Iligan City")
  await pickProvince(dialog, "m-province", "Lanao del Norte")
  await dialog.getByRole("button", { name: "Submit Log" }).click()
  const row = page.getByRole("row", { name: /Walk-in Guests \(E2E delete me\)/ })
  await expect(row).toBeVisible({ timeout: 20_000 })
  await expect(row.getByText("Accommodation", { exact: true })).toBeVisible()
  await expect(row.getByText("MANUAL")).toBeVisible()
  await expect(row.getByText("Harbor Test Inn (E2E delete me)")).toBeVisible()
  await shot(page, "100-g-manager-manual")
})

test("#115 navigation says Tourist Spots (link stays /destinations)", async ({ page }) => {
  await page.goto(`${BASE}/`)
  const nav = page.locator("header").getByRole("link", { name: "Tourist Spots", exact: true })
  await expect(nav).toHaveAttribute("href", "/destinations")
  await expect(page.locator("header").getByRole("link", { name: "Destinations", exact: true })).toHaveCount(0)
  await nav.click()
  await expect(page).toHaveURL(/\/destinations$/, { timeout: 60_000 })
  await expect(page).toHaveTitle(/Tourist Spots/)
  await expect(page.getByRole("region", { name: "Explore Naawan's Tourist Spots" }).getByRole("heading", { level: 1 })).toBeVisible({ timeout: 60_000 })
  await imagesLoaded(page)
  await shot(page, "115-a-nav-tourist-spots")
})

test("#126 admin dashboard: personalized greeting, minimal uniform design", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const adminHeading = page.getByRole("heading", { level: 1, name: /^Welcome, Admin/ })
  await expect(adminHeading).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText("Here's an overview of Naawan's tourism performance.")).toBeVisible()
  // Simplified (#245): four cards, Visitor Trends, Peak summary, Recent Activity
  for (const t of ["Total Visitors", "Active Tourist Spots", "Generated Itineraries", "Naawan Tourism Feedback"]) await expect(page.getByRole("region", { name: t, exact: true })).toBeVisible()
  for (const t of ["Visitor Trends", "Peak Visitor Analytics", "Recent Activity"]) await expect(page.getByRole("region", { name: t, exact: true })).toBeVisible()
  await expect(page.getByRole("region", { name: "Total Visitors", exact: true }).locator("svg.lucide")).toHaveCount(0) // text-only tiles
  await expect(page.locator("header").getByRole("button", { name: /Notifications|unread notifications/ })).toBeVisible()
  await expect(page.locator("header").getByRole("searchbox")).toHaveCount(0)
  await page.locator(".recharts-surface").first().waitFor({ timeout: 20_000 }).catch(() => {})
  await page.waitForTimeout(2000) // chart animations
  await expect(page.getByRole("heading", { level: 1, name: "Welcome, Admin System!" })).toBeVisible()
  await shot(page, "126-a-admin-dashboard")
  await shot(page, "126-b-admin-dashboard-full", true)

})

test("#124 old notifications and old feedback records open without an error page", async ({ page }) => {
  await adminLogin(page)
  // An application notification whose application was since removed → the list, with a notice
  await page.goto(`${BASE}/admin/applications/cm0removedapplication00`)
  await expect(page).toHaveURL(/\/admin\/applications\?removed=1$/, { timeout: 60_000 })
  await expect(page.getByRole("status").filter({ hasText: "The application from this notification is no longer available" })).toBeVisible()
  await expect(page.getByText("Page Not Found")).toHaveCount(0)
  await shot(page, "124-a-removed-application")

  // Old admin review links (from older notifications) open Naawan Tourism Feedback, not an error (#165)
  for (const old of ["/admin/feedback?highlight=cm0removedreview0000000#fb-cm0removedreview0000000", "/admin/dining-feedback?page=2", "/admin/accommodation-feedback"]) {
    await page.goto(`${BASE}${old}`)
    await expect(page).toHaveURL(/\/admin\/tourism-feedback/, { timeout: 60_000 })
    await expect(page.getByText("Page Not Found")).toHaveCount(0)
  }

  // Every notification on the admin Notifications page opens a real page
  await page.goto(`${BASE}/admin/notifications`)
  await expect(page.locator('a[href^="/api/notifications/"]').first()).toBeVisible({ timeout: 60_000 })
  const links = await page.locator('a[href^="/"]').evaluateAll((as) => [...new Set(as.map((a) => a.getAttribute("href")!).filter((h) => h.startsWith("/api/notifications/")))])
  expect(links.length).toBeGreaterThan(0) // each opens through /api/notifications/<id>/open (#136)
  for (const href of links.slice(0, 15)) {
    await page.goto(`${BASE}${href}`)
    await expect(page, href).toHaveURL(/\/admin\//)
    await expect(page.getByText("Page Not Found"), href).toHaveCount(0)
  }
})

test("#123/#125 no certification; QR codes live in each establishment's page (no QR Codes module)", async ({ page }) => {
  await adminLogin(page)
  // #123: no Mark Certified in the admin menu, no Certified badges in public
  await page.goto(`${BASE}/admin/destinations`)
  await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button", { name: "Actions" }).click()
  const menu = page.getByRole("menu")
  await expect(menu.getByRole("menuitem", { name: "Edit" })).toBeVisible()
  await expect(menu.getByText(/Mark Certified|Remove Certification/)).toHaveCount(0)
  await shot(page, "123-a-admin-menu-no-certified")
  await page.keyboard.press("Escape")
  for (const url of ["/destinations", "/destinations/beat-naawan-resort", "/accommodations/beat-naawan-resort", "/"]) {
    await page.goto(`${BASE}${url}`)
    await expect(page.getByText(/Certified/i)).toHaveCount(0)
    await expect(page.getByLabel(/Certified Tourism|Verified by the Naawan/)).toHaveCount(0)
  }
  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  await imagesLoaded(page)
  await shot(page, "123-b-public-no-certified")

  // #125: no QR Codes in the sidebar; the old link goes to the establishments
  const nav = page.locator("aside nav")
  await page.goto(`${BASE}/admin`)
  await expect(nav.getByRole("link", { name: "QR Codes" })).toHaveCount(0)
  await page.goto(`${BASE}/admin/qr-codes`)
  await expect(page).toHaveURL(/\/admin\/destinations$/, { timeout: 60_000 })
  // Inside the establishment: Visitor Check-In QR + Review QR, with download and copy link
  await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  const qr = page.getByRole("region", { name: "QR Codes" })
  await expect(qr.getByText("Check-In & Review QR", { exact: true })).toBeVisible({ timeout: 60_000 }) // #325: one QR
  await expect(qr.getByRole("region", { name: "Feedback QR Code" })).toHaveCount(0)
  await expect(qr.getByRole("link", { name: /Download/ }).first()).toBeVisible()
  const dl = await page.request.get(`${BASE}${await qr.getByRole("link", { name: /Download/ }).first().getAttribute("href")}`)
  expect(dl.headers()["content-type"]).toBe("image/png")
  await qr.scrollIntoViewIfNeeded()
  await shot(page, "125-a-spot-qr-section")
  // Dining: Review QR only (dining has no check-in)
  await page.goto(`${BASE}/admin/dining`)
  await page.getByRole("row", { name: /BARNS & BREWS/ }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  const dqr = page.getByRole("region", { name: "QR Codes" })
  await expect(dqr.getByRole("region", { name: "Feedback QR Code" })).toBeVisible({ timeout: 60_000 })
  await expect(dqr.getByText(/Check-In/)).toHaveCount(0)
  await dqr.scrollIntoViewIfNeeded()
  await shot(page, "125-b-dining-qr-section")
})

test("#119 listing cards: no category icons, no review counts, whole card clickable, no pagination", async ({ page }) => {
  const lists = [
    { url: "/destinations", shot: "119-a-tourist-spots", next: /\/destinations\/[a-z0-9-]+$/ },
    { url: "/dining", shot: "119-b-dining", next: /\/dining\/[a-z0-9-]+$/ },
    { url: "/accommodations", shot: "119-c-accommodation", next: /\/accommodations\/[a-z0-9-]+$/ },
  ]
  for (const l of lists) {
    await page.goto(`${BASE}${l.url}`)
    const cards = page.getByRole("article")
    await expect(cards.first()).toBeVisible({ timeout: 60_000 })
    // Category/type badge has no icon; rating has no "(N)"; no View Details / View Destination / Open
    await expect(cards.first().locator("span.absolute svg")).toHaveCount(0)
    await expect(cards.filter({ hasText: /★?\d\.\d\s*\(\d+\)/ })).toHaveCount(0)
    await expect(page.getByText(/^(View Details|View Destination|Open)$/)).toHaveCount(0)
    await expect(page.getByText(/Page \d+ of \d+/)).toHaveCount(0)
    await imagesLoaded(page)
    await shot(page, l.shot)
    // Clicking anywhere on the card (the description) opens its detail page
    await cards.first().locator("p").last().scrollIntoViewIfNeeded()
    const desc = (await cards.first().locator("p").last().boundingBox())!
    await page.mouse.click(desc.x + desc.width / 2, desc.y + desc.height / 2)
    await expect(page).toHaveURL(l.next, { timeout: 60_000 })
  }
  // Every tourist spot is on one page
  await page.goto(`${BASE}/destinations`)
  const count = Number((await page.getByText(/\d+ tourist spots? across Naawan/).textContent())!.match(/\d+/)![0])
  await expect(page.getByRole("article")).toHaveCount(count)
  // The public Activities directory was removed in #161 (its links redirect; covered by the #161 test)
})

test("#87 one standard Back button replaces breadcrumbs (public, admin, manager)", async ({ page }) => {
  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  await expect(page.getByRole("link", { name: "Back to Destinations" })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0)
  await shot(page, "87-a-public-back-button")
  await page.getByRole("link", { name: "Back to Destinations" }).click()
  await expect(page).toHaveURL(/\/destinations$/, { timeout: 60_000 })

  await adminLogin(page)
  await page.goto(`${BASE}/admin/accommodations/new`)
  const back = page.getByRole("link", { name: "Back to Accommodations" })
  await expect(back).toHaveCount(1) // one button, upper-left — no duplicate in the header
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0)
  await shot(page, "87-b-admin-back-button")
  await page.goto(`${BASE}/admin/accommodations`)
  await expect(page.getByRole("link", { name: /^Back to / })).toHaveCount(0) // top-level pages have none
})

test("#22 accommodation: type, check-in/out, map picker, auto slug, Active/Inactive; registration type", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "edits BEAT's accommodation type — evidence runs only")
  await adminLogin(page)
  await page.goto(`${BASE}/admin/accommodations`)
  await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  await page.waitForURL(/\/admin\/accommodations\/[^/]+\/edit/)
  await expect(page.locator("#slug")).toHaveCount(0)
  await expect(page.locator("#lat")).toHaveCount(0)
  await page.locator("#accommodationType").selectOption("Resort")
  await expect(page.locator("#checkInTime")).toBeVisible()
  await expect(page.getByLabel("Search location on map")).toBeVisible()
  await page.locator("#accommodationType").scrollIntoViewIfNeeded()
  await shot(page, "22-a-basic-info-type")

  await page.getByRole("combobox").filter({ hasText: /Active|Draft|Inactive/ }).first().click()
  await expect(page.getByRole("option", { name: "Inactive" })).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "22-b-status-draft-active-inactive")
  await page.keyboard.press("Escape")

  // Inline location map (v2 §6.1)
  await page.getByLabel("Search location on map").scrollIntoViewIfNeeded()
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  await shot(page, "22-c-find-location-on-map")

  await page.getByRole("heading", { name: "Accommodation Information" }).scrollIntoViewIfNeeded()
  await shot(page, "22-d-location-and-checkin")
  await page.getByRole("button", { name: "Save Changes" }).click()
  await expect(page.getByText(/saved|updated/i).first()).toBeVisible({ timeout: 20_000 })

  await page.goto(`${BASE}/register`)
  await page.getByRole("button", { name: "Accommodation" }).click()
  await expect(page.locator("#accommodationType")).toBeVisible()
  await page.locator("#accommodationType").scrollIntoViewIfNeeded()
  await shot(page, "22-e-registration-type")
})

// Creates "E2E Add Accommodation (delete me)" with 3 photos; cleanup48.ts removes it and its files.
test("#48 admin Add Accommodation sections A–G with photos on create; registration (Accommodation) layout", async ({ page }) => {
  const fx = process.env.E2E_FIXTURES
  test.skip(!fx, "needs E2E_FIXTURES")
  const name = "E2E Add Accommodation (delete me)"
  await adminLogin(page)
  await page.goto(`${BASE}/admin/accommodations/new`)
  await expect(page.getByRole("heading", { name: "Add Accommodation" })).toBeVisible({ timeout: 60_000 })
  for (const t of ["Basic Information", "Accommodation Photos", "Amenities", "Location", "Contact & Links", "Accommodation Information", "Room Accommodations", "Manager Assignment"])
    await expect(page.getByRole("region", { name: t, exact: true })).toBeVisible()
  await expect(page.getByText(/function hall/i)).toHaveCount(0)

  await page.locator("#name").fill(name)
  await page.locator("#shortDesc").fill("Automated end-to-end test listing")
  await page.locator("#description").fill("Automated end-to-end test accommodation — safe to delete.")
  await pinOnMap(page) // #329: the map fills in the address
  await page.locator("#contactPhone").fill("0927-000-0000")
  await page.getByRole("region", { name: "Amenities" }).getByRole("button").first().click()
  // Inline map (no popup) and the rooms table on create (v2 §6.1 concept)
  await expect(page.getByLabel("Search location on map").first()).toBeVisible()
  await expect(page.getByRole("button", { name: "Use my current location" }).first()).toBeVisible()
  await page.getByLabel("Room 1 category").fill("Test Chalet")
  await page.getByLabel("Room 1 name").fill("Test Chalet 1")
  await page.getByLabel("Room 1 capacity").fill("4")
  await page.getByLabel("Room 1 rate per night").fill("2500")
  await page.getByRole("button", { name: "Add Room" }).click()
  await page.getByLabel("Room 2 name").fill("Test Chalet 2")
  await page.getByLabel("Room 2 capacity").fill("2")
  await page.getByLabel("Room 2 rate per night").fill("1800")
  await expect(page.getByText("2 rooms added")).toBeVisible()
  await page.locator("#coverImageInput").setInputFiles(`${fx}/photo-1.jpg`)
  await page.locator("#extraPhotosInput").setInputFiles([`${fx}/photo-1.jpg`, `${fx}/photo-2.png`])
  await expect(page.getByRole("img", { name: /^Additional photo \d/ })).toHaveCount(2)
  await expect(page.getByRole("region", { name: "Live preview" }).getByText(name)).toBeVisible()
  await shot(page, "48-a-admin-add-top")
  await shot(page, "48-b-admin-add-full", true)

  await page.getByRole("button", { name: "Create Accommodation" }).click()
  await expect(page.getByText("Accommodation created!")).toBeVisible({ timeout: 90_000 })
  await page.waitForURL(/\/admin\/accommodations$/, { timeout: 60_000 })
  await page.getByRole("row", { name: new RegExp(name.replace(/[()]/g, "\\$&")) }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  await expect(page.getByRole("heading", { name: `Edit: ${name}` })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("img", { name: /^photo-\d/ })).toHaveCount(3) // cover + 2 additional
  // Rooms saved on create (they show as editable rows on the edit page)
  await expect(page.locator('input[value="Test Chalet 1"]')).toHaveCount(1)
  await expect(page.locator('input[value="Test Chalet 2"]')).toHaveCount(1)
  await shot(page, "48-c-created-with-photos")

  // Public registration — Accommodation
  await page.goto(`${BASE}/register`)
  await page.getByRole("button", { name: "Accommodation" }).click()
  const progress = page.getByRole("navigation", { name: "Application progress" })
  for (const t of ["Establishment Details", "Location", "Contact & Links", "Your Details", "Business Permit"])
    await expect(progress.getByText(t, { exact: true })).toBeVisible()
  const details = page.getByRole("region", { name: "Establishment Details" })
  await expect(details.locator("#accommodationType")).toBeVisible()
  await expect(details.getByText("Featured Image & Photos")).toBeVisible()
  await expect(details.getByText("Amenities", { exact: true })).toBeVisible()
  await page.locator("#name").fill("Naawan Seaside Inn")
  await page.locator("#description").fill("Sample description")
  await expect(page.getByRole("region", { name: "Preview" }).getByText("Naawan Seaside Inn")).toBeVisible()
  await shot(page, "48-d-registration-accommodation", true)
})

test("#23/#49/#57 Stay page (hero, chips, sort, grid/list/map), accommodation details, room details", async ({ page }) => {
  await page.goto(`${BASE}/accommodations`)
  const hero = page.getByRole("region", { name: "Where to Stay in Naawan" })
  await expect(hero.getByText("Relax · Unwind · Stay a Little Longer")).toBeVisible()
  await expect(hero.getByLabel("Search accommodations")).toBeVisible()
  const beat = page.getByRole("article", { name: "BEAT Naawan Resort" })
  await expect(beat.getByText("Resort", { exact: true })).toBeVisible() // type badge
  await expect(beat.getByText(/Maputi, Naawan/)).toBeVisible()
  await expect(beat.getByText(/\d\.\d/).first()).toBeVisible() // rating
  await expect(beat.getByText("/ night")).toBeVisible()
  await expect(beat.getByText("View Details")).toHaveCount(0) // the whole card is the link (v4 §2)
  const chips = page.getByRole("navigation", { name: "Accommodation types" })
  await expect(chips.getByRole("link", { name: "All types" })).toHaveAttribute("aria-current", "page")
  await expect(chips.getByRole("link", { name: "Budget Friendly" })).toHaveCount(0) // #281: only accommodation types in this row
  await expect(page.getByText(/Check Availability/i)).toHaveCount(0) // tourists contact the place directly (v2 §9.3)
  await expect(page.getByRole("region", { name: "Map of accommodations" })).toHaveCount(0) // 4-column grid, like the concept
  await imagesLoaded(page)
  await shot(page, "23-a-stay-page")

  await page.getByLabel("Search accommodations").fill("zzzz-nothing")
  await page.getByRole("button", { name: "Filter" }).click()
  await expect(page.getByText("No accommodations found")).toBeVisible()
  await page.goto(`${BASE}/accommodations`)
  await chips.getByRole("link", { name: "Resort", exact: true }).click()
  await expect(page).toHaveURL(/type=Resort/)
  await page.getByLabel("Price").selectOption("5000")
  await expect(page).toHaveURL(/maxPrice=5000/)
  await expect(page).toHaveURL(/type=Resort/)
  await page.getByLabel("Sort by").selectOption("price_asc")
  await expect(page).toHaveURL(/sort=price_asc/)
  await page.getByRole("link", { name: "List view" }).click()
  await expect(page).toHaveURL(/view=list/)
  await expect(page.getByRole("article", { name: "BEAT Naawan Resort" })).toBeVisible()
  await shot(page, "23-b-stay-filtered-list")
  // The price map from #49 is a view option
  await page.getByRole("link", { name: "Map view" }).click()
  await expect(page).toHaveURL(/view=map/)
  await expect(page.getByRole("region", { name: "Map of accommodations" })).toBeVisible()
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  await shot(page, "23-b2-stay-map-view")

  await page.getByRole("article", { name: "BEAT Naawan Resort" }).click()
  await expect(page.getByRole("heading", { name: "BEAT Naawan Resort", level: 1 })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("img", { name: "Verified by the Naawan Tourism Office" })).toHaveCount(0) // v4 §6: no certification badges
  await expect(page.getByRole("link", { name: "Back to Accommodations" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible()
  for (const r of ["Amenities", "Room Accommodations", "Contact Information", "Location", "Accommodation Information", "Reviews"])
    await expect(page.getByRole("region", { name: r, exact: true })).toBeVisible()
  await expect(page.getByRole("img", { name: /Map showing BEAT Naawan Resort/ })).toBeVisible()
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  await shot(page, "23-c-details-top")
  await shot(page, "23-d-details-full", true)

  const rooms = page.getByRole("region", { name: "Room Accommodations" })
  await rooms.getByRole("link", { name: "View Details — Pacific Chalet 1" }).click()
  await expect(page.getByRole("heading", { name: "Pacific Chalet 1", level: 1 })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("link", { name: "Back to BEAT Naawan Resort" })).toBeVisible()
  for (const r of ["Price", "Room Information", "Contact Information", "Location"])
    await expect(page.getByRole("region", { name: r, exact: true })).toBeVisible()
  await expect(page.getByText(/For room availability and reservations/)).toBeVisible()
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  await shot(page, "23-e-room-details")
})

// Throwaway manager + hidden accommodation (created/deleted by the evidence run).
test("#24/#51 manager Accommodation Management: hero, tabs, overview cards, rooms table, Edit Room modal", async ({ page }) => {
  const email = process.env.E2E_STAY_MANAGER_EMAIL
  test.skip(!email || !process.env.E2E_FIXTURES, "needs the throwaway accommodation manager")
  await page.goto(`${BASE}/admin/login`)
  await page.locator("#email").fill(email!)
  await page.locator("#password").fill(process.env.E2E_STAY_MANAGER_PASSWORD!)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/manager/, { timeout: 60_000 })

  await page.goto(`${BASE}/manager/establishments`)
  await page.getByRole("listitem").filter({ has: page.getByRole("heading", { name: "Harbor Test Inn (E2E delete me)" }) }).getByRole("link", { name: "Manage" }).click()
  await expect(page.getByRole("heading", { name: "Harbor Test Inn (E2E delete me)", level: 1 })).toBeVisible({ timeout: 60_000 })
  for (const t of ["Overview", "Rooms", "Photos", "Amenities", "Contact & Location", "Reviews"]) await expect(page.getByRole("tab", { name: t })).toBeVisible()
  await expect(page.getByText("Draft", { exact: true }).first()).toBeVisible()
  for (const r of ["Basic Information", "Room Accommodations", "Accommodation Photos", "Amenities", "Contact & Location"])
    await expect(page.getByRole("region", { name: r, exact: true })).toBeVisible()
  await expect(page.getByRole("region", { name: "Room Accommodations" }).getByRole("columnheader", { name: "Price (per night)" })).toBeVisible()
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  await shot(page, "51-a-overview")
  await shot(page, "51-b-overview-full", true)

  // Overview → Basic Information → Edit: Save is disabled until something changes
  await page.getByRole("region", { name: "Basic Information" }).getByRole("button", { name: "Edit" }).click()
  await expect(page.getByRole("button", { name: "Save Changes" })).toBeDisabled()
  await page.locator("#m-checkInTime").fill("14:00")
  await page.locator("#m-checkOutTime").fill("12:00")
  await page.getByRole("button", { name: "Save Changes" }).click()
  await expect(page.getByText(/Saved — the public page is updated/)).toBeVisible()
  await shot(page, "24-a-overview-tab")

  // Rooms → Edit Room modal
  await page.getByRole("tab", { name: "Rooms" }).click()
  await page.getByRole("button", { name: "Edit Deluxe Twin" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("button", { name: "Save Changes" })).toBeDisabled()
  await dialog.locator("#roomPhotos").setInputFiles(`${process.env.E2E_FIXTURES}/photo-1.jpg`)
  await expect(dialog.getByRole("img", { name: "Room photo 1" })).toBeVisible({ timeout: 30_000 })
  await dialog.locator("#roomBedCount").fill("2")
  await dialog.locator("#roomBedType").selectOption("Twin")
  await dialog.getByRole("button", { name: "Air Conditioning" }).click()
  await dialog.getByRole("button", { name: "Private Bathroom" }).click()
  for (const r of ["Room Photos", "Basic Information", "Room Capacity & Beds", "Price", "Room Amenities", "Display Status"])
    await expect(dialog.getByRole("region", { name: r, exact: true })).toBeVisible()
  await expect(dialog.getByText("Main Photo", { exact: true })).toBeVisible()
  await expect(dialog.getByRole("radio", { name: /Active/ })).toBeChecked()
  await expect(dialog.getByRole("button", { name: "Save Changes" })).toBeEnabled()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "24-b-edit-room-modal")
  await dialog.getByRole("button", { name: "Save Changes" }).click()
  await expect(dialog).toBeHidden({ timeout: 20_000 })
  const row = page.getByRole("region", { name: "Room Accommodations" }).getByRole("row", { name: /Deluxe Twin/ })
  await expect(row.getByRole("cell", { name: "2 people" })).toBeVisible()
  await expect(row.getByRole("cell", { name: "2 Twin Beds" })).toBeVisible()
  await expect(row.getByRole("cell", { name: "₱1,800.00" })).toBeVisible()
  await shot(page, "24-c-rooms-tab")

  await page.getByRole("tab", { name: "Contact & Location" }).click()
  await expect(page.getByRole("button", { name: /Location on Map/ })).toBeVisible()
  await expect(page.getByRole("tab", { name: "Contact & Location" })).toHaveAttribute("data-state", "active")
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await page.waitForTimeout(300)
  await shot(page, "24-d-contact-location-tab")
})

// Submits a clearly-labeled application; the evidence run deletes it.
test("#52 admin is notified of a new application (bell, Applications badge, New)", async ({ page }) => {
  const fx = process.env.E2E_FIXTURES
  test.skip(!fx, "writes a test application — evidence runs only")
  const name = "E2E Notify Inn (delete me)"
  await page.goto(`${BASE}/register`)
  await page.getByRole("button", { name: "Accommodation" }).click()
  await page.locator("#accommodationType").selectOption("Transient House")
  await page.locator("#name").fill(name)
  await page.locator("#description").fill("Automated e2e test application — safe to delete.")
  await pinOnMap(page) // #329: the map fills in the address
  await page.locator("#applicantName").fill("E2E Tester")
  await page.locator("#applicantEmail").fill("e2e.notify@lakbaynaawan.test")
  await page.locator("#photoInput").setInputFiles(`${fx}/photo-1.jpg`)
  await expect(page.locator('img[alt="Photo 1"]')).toBeVisible({ timeout: 30_000 })
  await page.locator("#permitInput").setInputFiles(`${fx}/permit.pdf`)
  await expect(page.getByText("permit.pdf")).toBeVisible({ timeout: 30_000 })
  await page.getByRole("button", { name: "Submit Application" }).click()
  await confirmPanel(page, "Submit Application")
  await expect(page.getByRole("heading", { name: "Application Submitted" })).toBeVisible({ timeout: 30_000 })

  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const appsLink = page.getByRole("link", { name: /^Applications/ })
  await expect(appsLink.getByLabel(/\d+ new/)).toBeVisible()
  await shot(page, "52-a-sidebar-and-bell-badges")

  await page.goto(`${BASE}/admin/notifications`)
  const notif = page.locator("div.rounded-2xl", { hasText: name }).filter({ hasText: "New Accommodation Application" }).first()
  await expect(notif).toBeVisible()
  await shot(page, "52-b-notification")

  await page.goto(`${BASE}/admin/applications`)
  const row = page.getByRole("row", { name: new RegExp(name.replace(/[()]/g, "\\$&")) })
  await expect(row.getByText("New", { exact: true })).toBeVisible()
  await expect(row.getByText("Pending Review")).toBeVisible()
  await shot(page, "52-c-applications-new")

  const before = Number((await appsLink.getByLabel(/\d+ new/).getAttribute("aria-label"))!.split(" ")[0])
  await page.goto(`${BASE}/admin/notifications`)
  await notif.getByRole("link", { name: "New Accommodation Application" }).click()
  await page.waitForURL(/\/admin\/applications\/[^/]+$/)
  // Wait for the server render (which marks it seen) before going back.
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible({ timeout: 60_000 })
  await page.goto(`${BASE}/admin/applications`)
  await expect(row.getByText("New", { exact: true })).toHaveCount(0)
  await expect(row.getByText("Pending Review")).toBeVisible()
  const badge = appsLink.getByLabel(/\d+ new/)
  if (before > 1) await expect(badge).toHaveAttribute("aria-label", `${before - 1} new`)
  else await expect(badge).toHaveCount(0)
  await shot(page, "52-d-after-opening")
})

// Leaves one review tagged "(E2E delete me)"; the evidence run deletes it.
test("#44 accommodation reviews only through the accommodation's QR code", async ({ page }) => {
  test.skip(true, "superseded by #325: one Check-In & Review QR per tourist spot/accommodation; reviews follow a check-in")
  test.skip(!process.env.E2E_FIXTURES, "writes a test review — evidence runs only")
  const comment = "Clean rooms and friendly staff. (E2E delete me)"
  // Public page: no review form any more, reviews still listed
  await page.goto(`${BASE}/accommodations/beat-naawan-resort`)
  await expect(page.getByRole("heading", { name: "Reviews", exact: true })).toBeVisible()
  await expect(page.getByText("Write a Review")).toHaveCount(0)
  await page.getByRole("heading", { name: "Reviews", exact: true }).scrollIntoViewIfNeeded()
  await shot(page, "44-a-public-no-form")

  await adminLogin(page)
  await page.goto(`${BASE}/admin/accommodations`)
  await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  const card = page.getByRole("region", { name: "Review QR Code" })
  const reviewUrl = (await card.getByRole("link", { name: "Preview" }).getAttribute("href"))!.trim() // #300
  // #99: BEAT's accommodation is part of the tourist spot, so it shares that place's one Review QR
  expect(reviewUrl).toMatch(/\/review\/beat-naawan-resort$/)
  await expect(card.getByRole("list", { name: "Available services" })).toContainText("Accommodation")
  const png = await page.request.get(`${BASE}${await card.getByRole("link", { name: "Download", exact: true }).getAttribute("href")}`)
  expect(png.headers()["content-type"]).toBe("image/png")
  await card.scrollIntoViewIfNeeded()
  await shot(page, "44-b-admin-review-qr")

  await page.goto(reviewUrl.replace(/^https?:\/\/[^/]+/, BASE))
  const main = page.locator("#main-content")
  await expect(main.getByText("Verified visit")).toBeVisible()
  await expect(main.getByRole("heading", { name: "BEAT Naawan Resort" })).toBeVisible()
  await main.getByRole("list", { name: "Services to review" }).getByRole("listitem").filter({ hasText: /^Accommodation/ }).click()
  await main.getByRole("button", { name: "Rate 5 out of 5 stars" }).click()
  await main.locator("#comment").fill(comment)
  await main.locator("#visitorName").fill("E2E Guest")
  await shot(page, "44-c-qr-review-page")
  await main.getByRole("button", { name: /Submit/ }).click()
  await expect(page.getByRole("heading", { name: "Review Submitted Successfully!" })).toBeVisible()

  await page.goto(`${BASE}/accommodations/review/${"0".repeat(32)}`)
  await expect(page.getByText("Page Not Found")).toBeVisible()

  // #165: pending until the accommodation's manager approves it (tested in #165)
  await page.goto(`${BASE}/accommodations/beat-naawan-resort`)
  await expect(page.getByText(comment)).toHaveCount(0)
})

test("#99 one Review QR per place: pick a service, review it with photos, Already Reviewed, Finish; moderated", async ({ page }) => {
  test.skip(true, "superseded by #325: one Check-In & Review QR per tourist spot/accommodation; reviews follow a check-in")
  test.skip(!process.env.E2E_FIXTURES, "writes test reviews — evidence runs only")
  const spotComment = "Beautiful place and clean pools. (E2E delete me)"
  const diningComment = "Grilled fish was fresh and fast. (E2E delete me)"
  // Manager → QR Codes style card: one QR, Available Services, Preview/Print + Download
  await adminLogin(page)
  await page.goto(`${BASE}/admin/accommodations`)
  await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  const card = page.getByRole("region", { name: "Review QR Code" })
  const services = card.getByRole("list", { name: "Available services" })
  for (const sv of ["Tourist Spot", "Accommodation"]) await expect(services).toContainText(sv)
  // BEAT's restaurant is linked by the tourism office in the live data; the dining step runs only while it is
  const hasDining = (await services.textContent())?.includes("Dining") ?? false
  await expect(card.getByRole("button", { name: "Print", exact: true })).toBeVisible()
  await card.scrollIntoViewIfNeeded()
  await shot(page, "99-a-review-qr-services")
  const [preview] = await Promise.all([page.waitForEvent("popup"), card.getByRole("button", { name: "Print", exact: true }).click()])
  await expect(preview.getByText("YOUR FEEDBACK")).toBeVisible()
  await expect(preview.getByText("REVIEW OUR SERVICES")).toBeVisible()
  await preview.waitForLoadState("load")
  await preview.setViewportSize({ width: 640, height: 900 })
  await preview.screenshot({ path: `${OUT}/99-b-print-template.png` })
  await preview.close()

  // Scan → only the approved services
  await page.goto(`${BASE}/review/beat-naawan-resort`)
  const main = page.locator("#main-content")
  await expect(main.getByRole("heading", { name: "What would you like to review?" })).toBeVisible({ timeout: 60_000 })
  const list = main.getByRole("list", { name: "Services to review" })
  await expect(list.getByRole("listitem")).toHaveCount(hasDining ? 3 : 2)
  await shot(page, "99-c-select-service")

  // Tourist Spot review with two optional photos
  await list.getByRole("listitem").filter({ hasText: /^Tourist Spot/ }).click()
  await expect(main.getByRole("form", { name: "Tourist Spot Review" })).toBeVisible()
  await main.getByRole("button", { name: "Submit Review" }).isDisabled()
  await main.getByRole("button", { name: "Rate 4 out of 5 stars" }).click()
  await main.locator("#reviewPhotos").setInputFiles([`${process.env.E2E_FIXTURES}/photo-1.jpg`, `${process.env.E2E_FIXTURES}/photo-2.png`])
  await expect(main.locator('img[alt^="Review photo"]')).toHaveCount(2, { timeout: 30_000 })
  // Comment is required
  await main.getByRole("button", { name: "Submit Review" }).click()
  await expect(main.getByText("Please write a short review")).toBeVisible()
  await main.locator("#comment").fill(spotComment)
  await main.locator("#visitorName").fill("E2E Guest")
  await main.locator("div.rounded-2xl.shadow-sm").first().scrollIntoViewIfNeeded()
  await shot(page, "99-d-spot-review-form")
  await main.getByRole("button", { name: "Submit Review" }).click()

  // Review another service; the reviewed one is locked
  await expect(main.getByRole("heading", { name: "Review Submitted Successfully!" })).toBeVisible({ timeout: 30_000 })
  await expect(main.getByText("Would you like to review another service?")).toBeVisible()
  await expect(list.getByRole("listitem").filter({ hasText: "Already Reviewed" })).toHaveCount(1)
  await expect(list.locator("button", { hasText: /^Review Tourist Spot/ })).toHaveCount(0)
  await main.locator("div.rounded-2xl.shadow-sm").first().scrollIntoViewIfNeeded()
  await shot(page, "99-e-review-another")
  const second = hasDining ? { kind: /^Review Dining/, comment: diningComment } : { kind: /^Review Accommodation/, comment: `Clean rooms by the pool. (E2E delete me)` }
  await list.getByRole("listitem").filter({ hasText: second.kind }).click()
  await main.getByRole("button", { name: "Rate 5 out of 5 stars" }).click()
  await main.locator("#comment").fill(second.comment)
  await main.locator("#visitorName").fill("E2E Guest")
  await main.getByRole("button", { name: "Submit Review" }).click()
  await expect(main.getByRole("heading", { name: "Review Submitted Successfully!" })).toBeVisible({ timeout: 30_000 })
  await expect(list.getByRole("listitem").filter({ hasText: "Already Reviewed" })).toHaveCount(2)
  await main.locator("div.rounded-2xl.shadow-sm").first().scrollIntoViewIfNeeded()
  await shot(page, "99-f-two-reviewed")
  // Same session: back on the picker, both still locked
  await page.reload()
  await expect(main.getByRole("list", { name: "Services to review" }).getByRole("listitem").filter({ hasText: "Already Reviewed" })).toHaveCount(2)
  await main.getByRole("button", { name: "Finish" }).click()
  await expect(main.getByRole("heading", { name: "Thank You!" })).toBeVisible()
  await expect(main.getByRole("link", { name: "Back to Homepage" })).toBeVisible()
  await main.locator("div.rounded-2xl.shadow-sm").first().scrollIntoViewIfNeeded()
  await shot(page, "99-g-finished")

  // Pending until approved; photos go with that review only
  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  await expect(page.getByText(spotComment)).toHaveCount(0)
  // Approving is the spot manager's job now (#165)
})

test("#50 destination page shows the connected accommodation's rooms", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "links BEAT's accommodation to its tourist spot — evidence runs only")
  await adminLogin(page)
  await page.goto(`${BASE}/admin/accommodations`)
  await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  await page.getByRole("combobox", { name: "Connected tourist spot" }).click()
  await page.getByRole("option", { name: "BEAT Naawan Resort" }).click()
  await page.getByRole("combobox", { name: "Connected tourist spot" }).scrollIntoViewIfNeeded()
  await shot(page, "50-a-admin-connected-spot")
  await page.getByRole("button", { name: "Save Changes" }).click()
  await expect(page.getByText("Changes saved.")).toBeVisible({ timeout: 20_000 })

  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  // Back + Share on the cover, text-only section tabs, sidebar cards (the cover carousel is the gallery, v3 §3)
  await expect(page.getByRole("link", { name: "Back to Destinations" })).toBeVisible()
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible()
  const tabs = page.getByRole("navigation", { name: "Destination sections" })
  for (const t of ["Overview", "Things to Do", "Accommodations", "Amenities", "Location & Contact"]) await expect(tabs.getByRole("link", { name: t })).toBeVisible()
  for (const r of ["About BEAT Naawan Resort", "Location & Contact", "Amenities"]) await expect(page.getByRole("region", { name: r })).toBeVisible()
  await expect(page.getByRole("heading", { name: "Things to Do", exact: true })).toBeVisible() // "View All" appears only when there are more than fit (#161)
  await page.locator(".leaflet-tile-loaded").first().waitFor({ timeout: 20_000 }).catch(() => {})
  await imagesLoaded(page)
  await shot(page, "50-0-destination-top")
  await shot(page, "50-0-destination-full", true)
  const section = page.getByRole("region", { name: "Accommodation at BEAT Naawan Resort" })
  await expect(section.getByRole("heading", { name: "Accommodation at BEAT Naawan Resort" })).toBeVisible()
  await expect(section.getByRole("link", { name: "View Details" })).toHaveCount(3)
  await expect(section.getByRole("link", { name: /View All Rooms/ })).toBeVisible()
  await expect(section.getByText("Casa Blanca Chalet")).toBeVisible()
  await section.scrollIntoViewIfNeeded()
  await section.screenshot({ path: `${OUT}/50-b-destination-accommodation.png` })

  await section.getByRole("link", { name: "View Details" }).first().click()
  await expect(page).toHaveURL(/\/accommodations\/beat-naawan-resort\/rooms\//)
  await expect(page.getByText("Room Information")).toBeVisible({ timeout: 60_000 })
  await shot(page, "50-c-room-details")
  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  await section.getByRole("link", { name: /View All Rooms/ }).click()
  await expect(page).toHaveURL(/\/accommodations\/beat-naawan-resort#rooms/)
})

test("#53 admin sidebar: groups collapsible (collapsed by default since #268), active highlight; dashboard cards", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const nav = page.locator("aside nav")
  for (const g of ["Establishments", "Itinerary Management", "Visitors & Reviews", "Reports", "System"]) {
    await expect(nav.getByRole("button", { name: new RegExp(`^${g.replace("&", "\\&")}`) })).toBeVisible()
  }
  // #268: every group starts collapsed; top-level links stay visible
  await expect(nav.getByRole("link", { name: /^Applications/ })).toHaveCount(0)
  await expect(nav.getByRole("link", { name: "Things to Do", exact: true })).toBeVisible()
  await expect(nav.getByRole("link", { name: "Audit Logs" })).toHaveCount(0)
  // The simplified dashboard (#245)
  await expect(page.getByRole("region", { name: "Visitor Trends" })).toBeVisible()
  await page.waitForTimeout(1200)
  await shot(page, "53-a-dashboard-sidebar")
  await shot(page, "53-a2-dashboard-full", true)

  // Each group opens and closes on its own; the others stay as they are
  await openGroup(nav, "Establishments")
  await nav.getByRole("button", { name: /^Itinerary Management/ }).click()
  await expect(nav.getByRole("link", { name: "Transport Fare Routes" })).toBeVisible()
  await expect(nav.getByRole("link", { name: /^Applications/ })).toBeVisible()
  await nav.getByRole("button", { name: /^Itinerary Management/ }).click()
  await expect(nav.getByRole("link", { name: "Transport Fare Routes" })).toHaveCount(0)
  await expect(nav.getByRole("link", { name: /^Applications/ })).toBeVisible()

  // Opening the page's group shows only that page highlighted
  await page.goto(`${BASE}/admin/tourism-feedback`) // #165
  await openGroup(nav, "Visitors & Reviews")
  await expect(nav.getByRole("link", { name: "Naawan Tourism Feedback" })).toHaveAttribute("aria-current", "page")
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1)
  await shot(page, "53-b-visitors-reviews-active")

  await page.goto(`${BASE}/admin/settings`)
  await openGroup(nav, "System")
  await expect(nav.getByRole("link", { name: "Settings", exact: true })).toHaveAttribute("aria-current", "page")
  await shot(page, "53-c-system-group")

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/admin/applications`)
  await page.getByRole("button", { name: "Open navigation" }).click()
  await openGroup(nav, "Establishments")
  await expect(nav.getByRole("link", { name: /^Applications/ })).toHaveAttribute("aria-current", "page")
  await page.waitForTimeout(400)
  await shot(page, "53-d-mobile-drawer")
})

test("#219 responsive system-wide: every page fits phones and tablets, quick links and footer don't overlap, photo arrows clear the title, sidebar out of Tab order, tables say they scroll", async ({ page }) => {
  test.setTimeout(900_000)
  // Some pages tidy their URL right after loading (itinerary); measure once that settles
  const fits = async () => {
    for (let i = 0; ; i++) {
      try { await page.waitForLoadState("domcontentloaded"); return await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) }
      catch (e) { if (i === 2) throw e; await page.waitForTimeout(1000) }
    }
  }
  const overlap = (a: { x: number; y: number; width: number; height: number } | null, b: typeof a) =>
    !!a && !!b && a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 && a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1
  // A page that replaces its own URL while loading (search) can abort the first load: try once more
  // Layout is measured once the HTML is in; a slow photo encode on a local dev server shouldn't hold the check up
  const open = async (r: string) => {
    const go = () => page.goto(`${BASE}${r}`, { timeout: 120_000, waitUntil: "domcontentloaded" })
    try { await go() } catch { await go() }
    await page.waitForTimeout(500)
  }
  const SPOT = process.env.E2E_GALLERY_SPOT ?? "beat-naawan-resort"
  const PUBLIC = ["/", "/about", "/destinations", `/destinations/${SPOT}`, "/dining", "/accommodations", "/activities", "/events", "/map", "/itinerary", "/travel-guide",
    "/search?q=falls", "/register", "/contact", "/feedback", "/privacy", "/terms", "/safety", "/itinerary/saved", "/admin/login", "/admin/forgot-password"]
  const STAFF = ["/admin", "/admin/destinations", "/admin/destinations/new", "/admin/dining/new", "/admin/accommodations/new", "/admin/activities/new", "/admin/transport-routes",
    "/admin/travel-guides/new", "/admin/ai-themes", "/admin/visitors", "/admin/users", "/admin/tourism-feedback", "/admin/feedback", "/admin/reports", "/admin/settings/categories"]

  // Small phone, standard phone, large phone, tablet, laptop
  for (const [w, h] of [[320, 640], [390, 844], [640, 900], [768, 1024], [1024, 768]] as const) {
    await page.setViewportSize({ width: w, height: h })
    for (const r of PUBLIC) {
      await open(r)
      expect(await fits(), `${r} at ${w}px`).toBe(true)
    }
  }

  // Footer: the logo doesn't run into the links (minimal footer, #273)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/about`)
  const footer = page.locator("footer")
  await footer.scrollIntoViewIfNeeded()
  expect(overlap(await footer.getByRole("link").first().boundingBox(), await footer.getByRole("link", { name: "About Us" }).boundingBox())).toBe(false)
  await shot(page, "219-b-footer-phone")

  // Destination cover: the photo arrows sit above the name, not on it
  await page.goto(`${BASE}/destinations/${SPOT}`)
  const next = page.getByRole("button", { name: "Next photo" })
  if (await next.count()) {
    const title = await page.locator("h1").first().boundingBox()
    expect(overlap(await next.boundingBox(), title)).toBe(false)
    expect(overlap(await page.getByRole("button", { name: "Previous photo" }).boundingBox(), title)).toBe(false)
    await shot(page, "219-c-cover-arrows-phone")
  }

  // Staff pages at a small phone and a tablet
  await adminLogin(page)
  for (const [w, h] of [[320, 640], [768, 1024]] as const) {
    await page.setViewportSize({ width: w, height: h })
    for (const r of STAFF) {
      await open(r)
      expect(await fits(), `${r} at ${w}px`).toBe(true)
    }
  }

  // The closed sidebar is out of the way and out of the Tab order; the menu opens it and Escape closes it
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/admin/destinations`)
  const sidebar = page.locator("aside", { has: page.locator('a[href="/admin"]') })
  await expect(sidebar).toBeHidden()
  await page.getByRole("button", { name: "Open navigation" }).click()
  await expect(sidebar).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(sidebar).toBeHidden()

  // A wide table keeps every column, says it scrolls sideways, and the fade goes once the end is reached
  const box = page.locator('[data-slot="table-container"]').first()
  await expect(box).toHaveAttribute("data-more-columns", "true")
  const hint = page.getByText("Swipe sideways to see every column").first()
  await hint.scrollIntoViewIfNeeded()
  await expect(hint).toBeVisible()
  await shot(page, "219-d-table-hint-phone")
  await box.evaluate((el) => el.scrollTo({ left: el.scrollWidth }))
  await expect(box).not.toHaveAttribute("data-more-columns", "true")
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.getByText("Swipe sideways to see every column")).toBeHidden() // no phone hint on a desktop

  // Naawan Tourism Feedback: the message gets the full width on a phone, Mark as Read below it
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/admin/tourism-feedback`)
  await shot(page, "219-e-tourism-feedback-phone")
})

test("#222 demo fare-route seeder: estimated routes for every registered ride, distance and time shown, itinerary prices every leg", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "runs against the demo database after `pnpm demo:seed:routes`")
  test.setTimeout(300_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/transport-routes?search=Kanapulan`)
  const table = page.getByRole("table").first()
  await expect(table).toBeVisible({ timeout: 60_000 })
  // Sample fares say so; each route shows its distance and the ride time the itinerary uses
  await expect(table.getByText("Estimated")).toHaveCount(0) // #405: no badge in the table
  await expect(table.getByRole("columnheader", { name: "Distance · Time" })).toBeVisible()
  await expect(table.getByText(/~\d+\.\d km · ~\d+ min/).first()).toBeVisible()
  // Only registered ride types; an upland falls is reached by habal-habal, never by van
  const text = await table.innerText()
  expect(text).toMatch(/Habal-habal/)
  expect(text).not.toMatch(/\bVan\b/)
  await shot(page, "222-a-estimated-routes")

  // An itinerary through two upland spots: every ride has a fare (none "Fare Not Available")
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  await openRides(page)
  const main = page.getByRole("main")
  await expect(main.getByText(/Habal-habal/).first()).toBeVisible()
  await expect(main.getByText("Fare Not Available")).toHaveCount(0)
  await main.getByText(/Habal-habal/).first().scrollIntoViewIfNeeded()
  await shot(page, "222-b-itinerary-priced")
})

test("#223 demo Travel Guide seeder: a guide for every spot from Naawan Bus Terminal, arrow directions, registered fares; no route → Needs Review and not public", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "runs against the demo database after `pnpm demo:seed:routes` and `pnpm demo:seed:guides`")
  test.setTimeout(300_000)
  const { execSync } = await import("node:child_process")
  const { Client } = await import("pg")
  const { readFileSync } = await import("node:fs")
  const env = Object.fromEntries(readFileSync(".env.staging", "utf8").split("\n").map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/)).filter(Boolean).map((m) => [m![1], m![2].replace(/^"(.*)"$/, "$1")]))
  const seedGuides = () => execSync("pnpm -s demo:seed:guides", { stdio: "pipe" }).toString()

  // Admin: every published spot has a guide, marked Sample, active
  await adminLogin(page)
  await page.goto(`${BASE}/admin/travel-guides`)
  const table = page.getByRole("table").first()
  await expect(table).toBeVisible({ timeout: 60_000 })
  await expect(table.getByText("Sample").first()).toBeVisible()
  await expect(table.getByRole("row", { name: /Kanapulan Falls/ })).toContainText("Active")
  await shot(page, "223-a-admin-guides")

  // Public: arrow directions specific to the spot, and the registered habal-habal fare
  await page.goto(`${BASE}/destinations/kanapulan-falls`)
  const guide = page.getByRole("region", { name: "Travel Guide" })
  // Numbered instruction lines (the editor's format, #239) and the registered fare
  await expect(guide).toContainText("From Naawan Bus Terminal, take a habal-habal east, inland toward Brgy. Tagbalogo.", { timeout: 60_000 })
  await expect(guide).toContainText("Get off at Kanapulan Falls entrance.")
  await expect(guide).toContainText(/Habal-habal: ₱\d+\.00 \(Registered Fare\)/)
  await guide.scrollIntoViewIfNeeded()
  await shot(page, "223-b-public-guide")

  // No registered route to the spot → the guide is saved as Needs Review and leaves the public page
  const db = new Client({ connectionString: env.DEMO_DIRECT_URL })
  await db.connect()
  const ids = (await db.query(`update "TransportRoute" r set "isActive" = false from "TouristSpot" t, "TouristSpot" k
    where t.slug = 'naawan-bus-terminal' and k.slug = 'kanapulan-falls' and r."isActive"
      and ((r."fromSpotId" = t.id and r."toSpotId" = k.id) or (r."fromSpotId" = k.id and r."toSpotId" = t.id)) returning r.id`)).rows.map((r) => r.id)
  try {
    expect(seedGuides()).toMatch(/1 need review/)
    await page.goto(`${BASE}/admin/travel-guides`)
    await expect(page.getByRole("table").first().getByRole("row", { name: /Kanapulan Falls/ })).toContainText("Needs Review", { timeout: 60_000 })
    await shot(page, "223-c-needs-review")
    await page.goto(`${BASE}/destinations/kanapulan-falls`)
    await expect(page.getByRole("region", { name: "Travel Guide" })).toContainText("Travel Guide Not Available", { timeout: 60_000 })
  } finally {
    await db.query(`update "TransportRoute" set "isActive" = true where id = any($1)`, [ids])
    await db.end()
    seedGuides()
  }
  // Re-running adds no duplicates: one guide per spot
  expect(seedGuides()).toMatch(/added 0/)
})

test("#221 demo establishments seeder: 20+ complete sample records per module, labeled, with photos, themes, routes and guides; usable in itineraries; each sample spot has its own manager", async ({ page, browser }) => {
  test.skip(!process.env.E2E_DEMO, "runs against the demo database after `pnpm demo:seed`")
  test.setTimeout(600_000)
  const count = async (re: RegExp) => Number((await page.getByText(re).first().innerText()).match(/\d+/)![0])

  // Public lists: 20+ places each, sample ones say so
  await page.goto(`${BASE}/destinations`)
  expect(await count(/\d+ tourist spots? across Naawan/)).toBeGreaterThanOrEqual(20)
  await expect(page.getByText(/\(Sample\)/).first()).toBeVisible()
  await page.goto(`${BASE}/dining`)
  expect(await count(/\d+ dining establishments? in Naawan/)).toBeGreaterThanOrEqual(20)
  await page.goto(`${BASE}/accommodations`)
  await expect(page.getByText("Baybay Homestay (Sample)").first()).toBeVisible({ timeout: 60_000 })
  await shot(page, "221-a-accommodations")
  await page.goto(`${BASE}/events`)
  await expect(page.getByText(/\(Sample\)/).first()).toBeVisible({ timeout: 60_000 })
  await shot(page, "221-b-events")

  // A sample spot is complete: labeled photo, fees, Things to Do, Travel Guide with a registered fare
  await page.goto(`${BASE}/destinations/patag-hilltop-viewpoint-sample`)
  await expect(page.locator("h1")).toHaveText("Patag Hilltop Viewpoint (Sample)", { timeout: 60_000 })
  await expect(page.getByText("not a real establishment")).toBeAttached()
  const guide = page.getByRole("region", { name: "Travel Guide" })
  await expect(guide).toContainText("From Naawan Bus Terminal, take a habal-habal")
  await expect(guide).toContainText(/Habal-habal: ₱\d+\.00 \(Registered Fare\)/)
  await shot(page, "221-c-sample-spot")
  await page.goto(`${BASE}/dining/maputi-grill-sutukil-sample`)
  await expect(page.locator("h1")).toContainText("Maputi Grill & Sutukil (Sample)", { timeout: 60_000 })
  await shot(page, "221-d-sample-dining")

  // Itinerary Themes: sample spots sit under the themes that fit their category
  await adminLogin(page)
  await page.goto(`${BASE}/admin/ai-themes`)
  await expect(page.getByRole("row", { name: /Mountain Adventure/ }).getByRole("link", { name: /Patag Hilltop Viewpoint \(Sample\)/ })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("row", { name: /Relaxation/ }).getByRole("link", { name: /Patag Hilltop/ })).toHaveCount(0)

  // Choose My Tourist Spots with two sample spots: every ride priced
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Patag Hilltop Viewpoint (Sample)", "Lubilan Twin Cascades (Sample)"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  await openRides(page)
  await expect(page.getByRole("main").getByText("Fare Not Available")).toHaveCount(0)
  await page.getByRole("main").getByText("Lubilan Twin Cascades (Sample)").first().scrollIntoViewIfNeeded()
  await shot(page, "221-e-itinerary-with-samples")

  // The sample spot's manager signs in and sees only that spot
  const ctx = await browser.newContext()
  const mgr = await ctx.newPage()
  await mgr.goto(`${BASE}/admin/login`)
  await mgr.locator("#email").fill("manager.patag-hilltop-viewpoint-sample@demo.lakbaynaawan.ph")
  await mgr.locator("#password").fill(process.env.E2E_ADMIN_PASSWORD!) // every demo account shares DEMO_PASSWORD
  await mgr.locator('button[type="submit"]').first().click()
  await mgr.waitForURL(/\/manager/, { timeout: 60_000 })
  await mgr.goto(`${BASE}/manager/spot`)
  await expect(mgr.locator("h1")).toContainText("Patag Hilltop Viewpoint (Sample)", { timeout: 60_000 })
  await shot(mgr, "221-f-sample-manager")
  await ctx.close()
})

test("#247 filters: Featured is gone; Tourist Spots, Dining and Accommodation open sorted Most Visited from the visitor records", async ({ page }) => {
  test.setTimeout(240_000)
  const { Client } = await import("pg")
  const { readFileSync } = await import("node:fs")
  const env = Object.fromEntries(readFileSync(".env.local", "utf8").split("\n").map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/)).filter(Boolean).map((m) => [m![1], m![2].replace(/^"(.*)"$/, "$1")]))
  const db = new Client({ connectionString: process.env.E2E_DATABASE_URL ?? env.DATABASE_URL })
  await db.connect()
  const names = (sql: string) => db.query(sql).then((r) => r.rows.map((x) => x.name as string))
  const cardNames = () => page.getByRole("main").locator("h3").allInnerTexts()
  const sortBox = () => page.getByRole("combobox", { name: "Sort by" }).first()

  // Tourist Spots: highest recorded headcount first, no Featured
  const spots = await names(`select name from "TouristSpot" where status = 'PUBLISHED' and slug <> 'naawan-bus-terminal' order by "visitCount" desc, name asc limit 6`)
  await page.goto(`${BASE}/destinations`)
  await expect(sortBox()).toContainText("Most Visited", { timeout: 60_000 })
  await expect(page.getByRole("main").getByText("Featured", { exact: true })).toHaveCount(0)
  expect((await cardNames()).slice(0, spots.length)).toEqual(spots)
  await shot(page, "247-a-spots-most-visited")
  await sortBox().click()
  await expect(page.getByRole("option", { name: "Featured" })).toHaveCount(0)
  await page.keyboard.press("Escape")

  // Accommodation: most recorded accommodation visitors first (never spot check-ins)
  const stays = await names(`select a.name from "Accommodation" a left join "VisitorLog" v on v."accommodationId" = a.id
    where a.status = 'PUBLISHED' group by a.id, a.name order by coalesce(sum(v."groupSize"), 0) desc, a.name asc`)
  await page.goto(`${BASE}/accommodations`)
  await expect(sortBox()).toContainText("Most Visited", { timeout: 60_000 })
  expect((await cardNames()).slice(0, stays.length)).toEqual(stays)
  await shot(page, "247-b-stays-most-visited")

  // Dining: no dining visit records exist, so a stable alphabetical order rather than an invented ranking
  await page.goto(`${BASE}/dining`)
  await expect(sortBox()).toContainText("Most Visited", { timeout: 60_000 })
  const dining = await cardNames()
  expect(dining).toEqual([...dining].sort((a, b) => a.localeCompare(b)))
  await shot(page, "247-c-dining-most-visited")
  await db.end()
})

test("#237 Tourist Spot Details uses the itinerary's Travel Guide design; neither shows a duplicate 'Also registered' fare", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "needs Travel Guides (demo database after `pnpm demo:seed`)")
  test.setTimeout(300_000)
  // Spot page: the same green card — ride, km, time, the registered fare once, numbered steps, Google Maps
  await page.goto(`${BASE}/destinations/kanapulan-falls`)
  const guide = page.getByRole("region", { name: "Travel Guide" })
  const card = guide.getByRole("region", { name: "How to get to Kanapulan Falls" })
  await expect(card).toBeVisible({ timeout: 90_000 })
  await expect(guide).toContainText("Starting point: Naawan Bus Terminal")
  await expect(card.getByLabel("Travel to this stop")).toContainText(/Habal-habal\s*•\s*\d+\.\d km\s*•\s*~\d+ min/)
  await expect(card.getByRole("list", { name: "Fares" })).toContainText(/Habal-habal: ₱\d+\.00 \(Registered Fare\)/)
  const steps = card.getByRole("list", { name: "Travel steps" }).getByRole("listitem")
  await expect(steps.first()).toContainText("From Naawan Bus Terminal, take a habal-habal")
  await expect(steps.last()).toContainText("Get off at Kanapulan Falls entrance.")
  await expect(card.getByRole("link", { name: /View Route on Google Maps/ })).toHaveAttribute("href", /origin=8\.4335%2C124\.2925/)
  await expect(guide).not.toContainText("Total Fare") // the fare shows once, in the card
  await expect(guide).not.toContainText("Also registered")
  await guide.scrollIntoViewIfNeeded()
  await shot(page, "237-a-spot-travel-guide")

  // Itinerary: two in-town spots with both Tricycle and Bajaj registered — only the ride used is shown
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Joehanz Swimming Pool", "Naawan Boulevard"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  await openRides(page)
  await expect(page.getByRole("main").getByText("(Registered Fare)").first()).toBeVisible()
  await expect(page.getByRole("main")).not.toContainText("Also registered")
  await page.getByRole("main").getByText("(Registered Fare)").last().scrollIntoViewIfNeeded()
  await shot(page, "237-b-itinerary-no-duplicate-fare")
})

test("#238 PDF and PNG include the complete How to Get There for every ride, Day by Day, with no duplicate fare", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "needs registered fare routes (demo database)")
  test.setTimeout(300_000)
  const { readFileSync } = await import("fs")
  // A 2-day plan through four spots
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park", "Joehanz Swimming Pool", "Naawan Boulevard"], { days: 2 })
  await fillPanels(page)
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()

  // Read the export layout while it's mounted for the capture
  await page.evaluate(() => {
    const w = window as unknown as { __exports: string[] }
    w.__exports = []
    new MutationObserver(() => {
      const el = document.querySelector('[aria-label="Itinerary export"]') as HTMLElement | null
      if (el) w.__exports.push(el.innerText)
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole("button", { name: "Save As" }).click()
  const [png] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PNG" }).click()])
  await png.saveAs(`${OUT}/238-a-itinerary.png`)
  const text = await page.evaluate(() => (window as unknown as { __exports: string[] }).__exports.at(-1) ?? "")
  // Every destination has its guide: starting point, ride, distance, time, fare and steps
  // (innerText follows the uppercase styling of the label, so those checks ignore case)
  const guides = text.match(/How to Get There · from /gi) ?? []
  expect(guides.length).toBe(4)
  expect(text).toMatch(/How to Get There · from Naawan Bus Terminal/i)
  expect(text).toMatch(/Habal-habal\s*•\s*\d+\.\d km\s*•\s*~\d+ min\s*•\s*₱[\d,]+\.00\s*\(Registered Fare\)/)
  expect(text).toContain("Get off at Kanapulan Falls entrance.") // the Admin's own instructions (#334)
  expect(text).not.toMatch(/agree on the fare with the driver|Tricycles and habal-habal are common/) // nothing system-written (#334)
  expect(text).toMatch(/Day 1[\s\S]*How to Get There[\s\S]*Day 2[\s\S]*How to Get There/i)
  expect(text).not.toContain("Also registered")
  expect(text).not.toContain("View Route on Google Maps") // a button can't be clicked on paper
  // The PNG is the whole layout, uncropped
  const head = readFileSync(`${OUT}/238-a-itinerary.png`)
  expect(head.readUInt32BE(20)).toBeGreaterThan(2500)

  // PDF: the same layout on A4 pages
  await page.getByRole("button", { name: "Save As" }).click()
  const [pdf] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PDF" }).click()])
  await pdf.saveAs(`${OUT}/238-b-itinerary.pdf`)
  const pages = (readFileSync(`${OUT}/238-b-itinerary.pdf`, "latin1").match(/\/Type \/Page[^s]/g) ?? []).length
  expect(pages).toBeGreaterThanOrEqual(2)
  expect(await page.evaluate(() => (window as unknown as { __exports: string[] }).__exports.at(-1) ?? "")).toBe(text) // same content as the PNG
})

test("#251 a spot open 8:00 AM – 5:00 PM isn't reported as closing at 05:00", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "uses spots whose hours are stored as AM/PM (demo database)")
  test.setTimeout(300_000)
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park", "Joehanz Swimming Pool", "Naawan Boulevard"], { days: 2 })
  await fillPanels(page)
  const notes = page.getByRole("main")
  await expect(notes.getByText("Important Notes").first()).toBeVisible({ timeout: 60_000 })
  await expect(notes).not.toContainText(/closes at 0?5:00/)
  await expect(notes).not.toContainText("Kanapulan Falls closes at")
  await notes.getByText("Important Notes").first().scrollIntoViewIfNeeded()
  await shot(page, "251-a-no-false-closing-note")
})

test("#245 simplified Admin Dashboard: four cards, Visitor Trends, compact Peak summary, Recent Activity; details moved to Reports", async ({ page }) => {
  test.setTimeout(240_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  await expect(page.getByRole("heading", { level: 1, name: /^Welcome/ })).toBeVisible({ timeout: 60_000 })
  // Only the four essential cards, no mini-charts or percentage chips
  const cards = ["Total Visitors", "Active Tourist Spots", "Generated Itineraries", "Naawan Tourism Feedback"]
  for (const t of cards) await expect(page.getByRole("region", { name: t, exact: true })).toBeVisible()
  for (const t of cards) await expect(page.getByRole("region", { name: t, exact: true }).locator("svg")).toHaveCount(0)
  // Removed from the dashboard
  for (const t of ["Visitor Groups", "Feedback Sentiment", "Visitor Source — QR vs Manual", "Top Destinations by Visits", "Visitor Demographics", "Peak Visiting Hours", "Visits by Day of Week", "Quick Actions"])
    await expect(page.getByRole("region", { name: t, exact: true })).toHaveCount(0)
  // One Visitor Trends chart with This Week / This Month / This Year
  const trends = page.getByRole("region", { name: "Visitor Trends" })
  await expect(trends.getByRole("navigation", { name: "Visitor Trends period" }).getByRole("link")).toHaveText(["This Week", "This Month", "This Year"])
  await trends.getByRole("link", { name: "This Year" }).click()
  await expect(page).toHaveURL(/trend=year/, { timeout: 60_000 })
  await expect(trends.getByRole("link", { name: "This Year" })).toHaveAttribute("aria-current", "true")
  await expect(trends).toContainText("This Year")
  // Peak Visitor summary: three cards and the filters, no charts on the dashboard
  const peak = page.getByRole("region", { name: "Peak Visitor Analytics" })
  await expect(peak.getByRole("group", { name: "Period" }).getByRole("button")).toHaveText(["This Week", "This Month", "This Year", "Custom Date Range"])
  await expect(peak.getByRole("combobox", { name: "Tourist Spot" })).toBeVisible()
  await expect(peak.getByRole("img", { name: /Visitor Trends/ })).toHaveCount(0)
  // Recent Activity: latest records, feedback and what needs attention, each with View All
  const recent = page.getByRole("region", { name: "Recent Activity" })
  for (const h of ["Latest Visitor Records", "Recent Tourism Feedback", "Needs Attention"]) await expect(recent.getByRole("heading", { name: h })).toBeVisible()
  await expect(recent.getByRole("link", { name: "View All" })).toHaveCount(3)
  await page.waitForTimeout(3500) // chart animation
  await shot(page, "245-a-dashboard", true)

  // The details are in Reports → Detailed Analytics
  await peak.getByRole("link", { name: /charts in Reports/ }).click()
  await page.waitForURL(/\/admin\/reports/, { timeout: 60_000 })
  const details = page.getByRole("region", { name: "Detailed Analytics" })
  for (const t of ["Top Destinations by Visits", "Visitor Demographics", "Peak Visiting Hours", "Visits by Day of Week", "Peak Visitor Analytics"]) await expect(details.getByRole("region", { name: t, exact: true })).toBeVisible({ timeout: 60_000 })
  await details.scrollIntoViewIfNeeded()
  await page.waitForTimeout(3500)
  await shot(page, "245-b-reports-detailed-analytics", true)

  // Phone: cards two by two, nothing wider than the screen
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/admin`)
  await expect(page.getByRole("region", { name: "Total Visitors", exact: true })).toBeVisible({ timeout: 60_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await shot(page, "245-c-dashboard-phone")
})

test("#239 Travel Guide editor: several rides on one route, each registered fare, plain instructions, map distance and time, Live Preview", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "edits a demo Travel Guide (demo database)")
  test.setTimeout(300_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/travel-guides`)
  await page.getByRole("row", { name: /Naawan Boulevard/ }).getByRole("link", { name: /Edit/ }).click()
  const form = page.getByRole("form", { name: "Travel Guide" })
  await expect(form).toBeVisible({ timeout: 60_000 })
  // No numbered circles on the section headings; the four sections of the mock-up
  for (const h of ["Choose Transportation", "Select Fare Route", "How to Get There", "Route Details"]) await expect(form.getByRole("heading", { name: h })).toBeVisible()
  await expect(form.locator("#guideStart")).toHaveValue("Naawan Bus Terminal")
  // Two rides that follow the same route: each shows its own registered fare
  await expect(form.getByRole("checkbox", { name: "Tricycle" })).toBeChecked()
  await form.getByRole("checkbox", { name: "Bajaj" }).check()
  const fares = form.getByRole("region", { name: "Select Fare Route" })
  await expect(fares.getByRole("combobox", { name: "Tricycle fare route" })).toHaveValue(/.+/)
  await expect(fares.getByRole("combobox", { name: "Bajaj fare route" })).toHaveValue(/.+/)
  await expect(fares.getByText("Registered Fare", { exact: true })).toHaveCount(2)
  // Instructions: plain fields, add and remove
  const instructions = form.getByRole("region", { name: "How to Get There" })
  await instructions.getByRole("textbox", { name: "Instruction 1" }).fill("From Naawan Bus Terminal, take a Tricycle or Bajaj.")
  await instructions.getByRole("button", { name: "Add Instruction" }).click()
  await instructions.getByRole("textbox", { name: "Instruction 4" }).fill("Watch for the boulevard sign.")
  await instructions.getByRole("button", { name: "Remove instruction 4" }).click()
  await expect(instructions.getByRole("textbox", { name: "Instruction 4" })).toHaveCount(0)
  // Distance and time from the map route, read-only (no fields to type them)
  await expect(form.getByLabel("Route distance and time")).toContainText(/\d+\.\d km · ~\d+ min/, { timeout: 30_000 })
  await expect(form.getByRole("textbox", { name: /km|Travel Time/i })).toHaveCount(0)
  // Live Preview: both rides, both fares, numbered instructions, Google Maps
  const preview = page.getByRole("complementary", { name: "Live Preview" })
  await expect(preview.getByLabel("Travel to this stop")).toContainText("Tricycle / Bajaj")
  await expect(preview.getByRole("list", { name: "Fares" }).getByRole("listitem")).toHaveCount(2)
  await expect(preview.getByRole("list", { name: "Travel steps" }).getByRole("listitem").first()).toContainText("From Naawan Bus Terminal, take a Tricycle or Bajaj.")
  await expect(preview.getByRole("link", { name: /View Route on Google Maps/ })).toBeVisible()
  await shot(page, "239-a-editor", true)
  await form.getByRole("button", { name: "Update Travel Guide" }).click()
  await expect(form.getByRole("status")).toContainText("Changes saved.", { timeout: 60_000 })

  // The spot page shows the same
  await page.goto(`${BASE}/destinations/naawan-boulevard`)
  const guide = page.getByRole("region", { name: "Travel Guide" })
  await expect(guide.getByLabel("Travel to this stop")).toContainText(/Tricycle \/ Bajaj\s*•\s*\d+\.\d km\s*•\s*~\d+ min/, { timeout: 60_000 })
  await expect(guide.getByRole("list", { name: "Fares" }).getByRole("listitem")).toHaveCount(2)
  await expect(guide).toContainText("From Naawan Bus Terminal, take a Tricycle or Bajaj.")
  await guide.scrollIntoViewIfNeeded()
  await shot(page, "239-b-spot-page")

  // Phone: the editor and its preview stack
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goBack()
  await page.goto(`${BASE}/admin/travel-guides`)
  await page.getByRole("row", { name: /Naawan Boulevard/ }).getByRole("link", { name: /Edit/ }).click()
  await expect(page.getByRole("form", { name: "Travel Guide" })).toBeVisible({ timeout: 60_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
})

test("#241 no Tourist Accounts: no sign-in anywhere; finalize, then Save Itinerary without an account; My Saved Itineraries and a recovery link; staff sign-in unchanged", async ({ page, browser }) => {
  test.setTimeout(300_000)
  // No tourist sign-in or account pages
  await page.goto(`${BASE}/`)
  await expect(page.locator("header").getByRole("link", { name: /Sign In|My Account/ })).toHaveCount(0)
  await page.goto(`${BASE}/account/sign-in`)
  await expect(page).toHaveURL(/\/itinerary\/saved/, { timeout: 60_000 })
  expect((await page.request.get(`${BASE}/api/tourist-auth/session`)).status()).toBe(404)

  // Plan freely; Save Itinerary appears only after Finalize, with no sign-in prompt
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero.getByRole("button", { name: /Finalize Itinerary/ })).toBeVisible({ timeout: 90_000 })
  await expect(page.getByRole("button", { name: "Save Itinerary" })).toHaveCount(0)
  await hero.getByRole("button", { name: /Finalize Itinerary/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await page.getByRole("button", { name: "Save Itinerary" }).first().click()
  const save = page.getByRole("dialog").filter({ hasText: "No account needed" })
  await expect(save.getByRole("group", { name: "Title suggestions" }).getByRole("button").first()).toBeVisible()
  await save.getByRole("group", { name: "Title suggestions" }).getByRole("button").first().click()
  const title = await save.getByLabel("Itinerary title").inputValue()
  expect(title.length).toBeGreaterThan(3)
  await expect(save.getByRole("checkbox", { name: /Share this itinerary with other travelers/ })).not.toBeChecked() // never shared by default
  await shot(page, "241-a-save-without-account")
  await save.getByRole("button", { name: "Save Itinerary" }).click()
  const done = page.getByRole("dialog").filter({ hasText: "Itinerary Saved" })
  await expect(done.getByRole("status")).toContainText(title, { timeout: 60_000 })
  await expect(done).toContainText("/itinerary?saved=")
  await done.getByRole("button", { name: "Close", exact: true }).first().click()
  await expect(page.getByRole("button", { name: "Save Itinerary" })).toHaveCount(0) // saved: no second save

  // My Saved Itineraries on this device, then open it: the full plan, no Save button
  await page.goto(`${BASE}/itinerary/saved`)
  const card = page.getByRole("listitem", { name: title })
  await expect(card).toContainText("1 day", { timeout: 60_000 })
  await expect(card).toContainText("2 destinations")
  const recovery = await page.getByLabel("Private recovery link").inputValue()
  await shot(page, "241-b-my-saved-itineraries")
  await card.getByRole("link", { name: title }).click() // #319: the card itself opens it
  await expect(page.getByRole("region", { name: "Itinerary header" })).toBeVisible({ timeout: 90_000 })
  await expect(page.getByRole("main")).toContainText("Kanapulan Falls")
  await expect(page.getByRole("button", { name: "Save Itinerary" })).toHaveCount(0)

  // Another device: the recovery link brings the saved itinerary there
  const other = await browser.newContext()
  const p2 = await other.newPage()
  await p2.goto(recovery)
  await expect(p2.getByRole("status")).toContainText("added to this device", { timeout: 60_000 })
  await expect(p2.getByRole("listitem", { name: title })).toBeVisible()
  await shot(p2, "241-c-recovery-link")
  await other.close()

  // Staff sign-in still works
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  await expect(page.getByRole("heading", { level: 1, name: /^Welcome/ })).toBeVisible({ timeout: 60_000 })
})

test("#242 Explore Other Itineraries: save and share, browse with search and filters, simple preview, Use This Itinerary as a new draft; the original is unchanged", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "saves shared itineraries (demo database)")
  test.setTimeout(400_000)
  const title = `Falls Loop ${Date.now().toString(36)}`
  const finalize = async () => {
    const hero = page.getByRole("region", { name: "Itinerary header" })
    await hero.getByRole("button", { name: /Finalize Itinerary/ }).click({ timeout: 90_000 })
    await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  }
  const saveAs = async (name: string, share: boolean) => {
    await page.getByRole("button", { name: "Save Itinerary" }).first().click()
    const dlg = page.getByRole("dialog").filter({ hasText: "No account needed" })
    await dlg.getByLabel("Itinerary title").fill(name)
    if (share) await dlg.getByRole("checkbox", { name: /Share this itinerary/ }).check()
    await dlg.getByRole("button", { name: "Save Itinerary" }).click()
    await expect(page.getByRole("dialog").filter({ hasText: "Itinerary Saved" })).toBeVisible({ timeout: 60_000 })
    await page.keyboard.press("Escape")
  }

  // A visitor makes their own itinerary and shares it
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Bolyok Spring"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await finalize()
  await saveAs(title, true)

  // Plan My Itinerary has three even options; the third opens Explore Other Itineraries
  await page.goto(`${BASE}/itinerary`)
  await page.getByRole("button", { name: /Plan My Itinerary/ }).click({ timeout: 60_000 })
  const cards = page.getByRole("dialog").getByRole("article")
  await expect(cards).toHaveCount(3)
  await expect(cards.nth(2)).toContainText("Explore Other Itineraries")
  await expect(cards.nth(2)).toContainText("Discover itineraries created and shared by other travelers. Use one for your own trip.")
  await shot(page, "242-a-three-options")
  await cards.nth(2).getByRole("button", { name: /Continue/ }).click()
  await page.waitForURL(/\/itinerary\/explore/, { timeout: 60_000 })

  // Explore: search, filters, cards with Created/Modified label, days, travelers and destinations
  await page.getByLabel("Search itineraries").fill(title)
  await page.getByLabel("Trip Duration").selectOption("1")
  await page.getByRole("button", { name: "Apply" }).click()
  const card = page.getByRole("listitem", { name: title })
  await expect(card).toBeVisible({ timeout: 60_000 })
  await expect(card).toContainText("Created Itinerary")
  await expect(card).toContainText("1 Day")
  await expect(card).toContainText("1 Traveler")
  await expect(card).toContainText("Kanapulan Falls")
  await page.getByLabel("Trip Duration").selectOption("3")
  await page.getByRole("button", { name: "Apply" }).click()
  await expect(page.getByRole("listitem", { name: title })).toHaveCount(0, { timeout: 60_000 })
  await page.goto(`${BASE}/itinerary/explore`)
  await shot(page, "242-b-explore")

  // Preview: simple, with Trip Overview and Included Destinations on the right and one Use This Itinerary
  await page.goto(`${BASE}/itinerary/explore?q=${encodeURIComponent(title)}`)
  await page.getByRole("listitem", { name: title }).getByRole("link", { name: title }).click() // #363: the card opens it
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText("Shared by a Traveler")).toBeVisible()
  await expect(page.getByRole("region", { name: "Trip Overview" })).toContainText("Est. Budget")
  await expect(page.getByRole("region", { name: "Included Destinations" })).toContainText("Bolyok Spring")
  await expect(page.getByRole("list", { name: "Day 1 destinations" })).toContainText("Entrance Fee")
  await expect(page.getByRole("link", { name: "Use This Itinerary" })).toHaveCount(1)
  for (const gone of [/Save Itinerary/, /Export/, /Download/]) await expect(page.getByRole("button", { name: gone })).toHaveCount(0)
  await shot(page, "242-c-preview", true)
  await expect(page.getByRole("link", { name: /Back to Explore Other Itineraries/ })).toBeVisible()

  // Use This Itinerary: the Draft Itinerary with everything loaded; finalize and save a separate copy
  await page.getByRole("link", { name: "Use This Itinerary" }).click()
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero).toContainText(title, { timeout: 90_000 })
  await expect(hero.getByRole("button", { name: /Back to Explore Other Itineraries/ })).toBeVisible()
  await expect(page.getByRole("main")).toContainText("How to Get There")
  await expect(page.getByRole("button", { name: "Save Itinerary" })).toHaveCount(0) // not before Finalize
  await shot(page, "242-d-use-this-itinerary")
  await finalize()
  await saveAs(`${title} copy`, false)

  // The original is unchanged; the private copy isn't listed
  await page.goto(`${BASE}/itinerary/explore?q=${encodeURIComponent(title)}`)
  await expect(page.getByRole("listitem", { name: title })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("listitem", { name: `${title} copy` })).toHaveCount(0)

  // An untouched Ready-Made itinerary can be saved but not shared
  await openAutomated(page)
  await page.getByRole("dialog").getByRole("button", { name: /Nature & Waterfalls — select theme/ }).click({ timeout: 60_000 })
  await generateReady(page)
  await finalize()
  await page.getByRole("button", { name: "Save Itinerary" }).first().click()
  const saveDlg = page.getByRole("dialog").filter({ hasText: "No account needed" })
  // #323: the share option is there but disabled, with the reason
  await expect(saveDlg.getByRole("checkbox", { name: /Share this itinerary/ })).toBeDisabled({ timeout: 60_000 })
  await expect(saveDlg).toContainText("Customize this itinerary before sharing it with other travelers.")
})

test("#243 itinerary flow: Ready-Made theme → Trip Details → (Route Order, #265) → Generate; Personalize with two steps and no Optimize toggle; Back to Itinerary goes home", async ({ page }) => {
  test.setTimeout(300_000)
  await openPlanner(page, "Ready-Made Itinerary")
  const dlg = page.getByRole("dialog")
  // Theme selection: new subtitle, Select Theme (choosing doesn't generate yet)
  await expect(dlg).toContainText("Choose a travel theme to start planning your Naawan trip.", { timeout: 60_000 })
  const theme = dlg.getByRole("button", { name: /Nature & Waterfalls — select theme/ })
  await expect(theme).toContainText("Select Theme")
  await theme.click()
  await expect(page.getByRole("region", { name: "Itinerary header" })).toHaveCount(0)

  // Trip Details: days, travelers, starting point, date; Back keeps the theme
  await expect(dlg.getByRole("heading", { name: "Trip Details" })).toBeVisible()
  await dlg.getByLabel("Number of Days").selectOption("2")
  await dlg.getByRole("button", { name: "More Adults" }).click()
  await expect(dlg.getByLabel("Starting Point")).toHaveValue("bus-terminal")
  await expect(dlg.getByLabel("Travel Date")).toBeVisible()
  await expect(dlg.getByRole("region", { name: "Schedule & Visit Time" })).toHaveCount(0) // the theme picks the places
  await expect(dlg.getByRole("button", { name: "Next" })).toBeVisible() // #265: Route Order Preference comes next
  await shot(page, "243-a-ready-made-trip-details")
  await dlg.getByRole("button", { name: "Back" }).click()
  await expect(dlg.getByRole("button", { name: /Nature & Waterfalls — select theme/ })).toHaveAttribute("aria-pressed", "true")
  await dlg.getByRole("button", { name: /Nature & Waterfalls — select theme/ }).click()
  await expect(dlg.getByLabel("Number of Days")).toHaveValue("2") // kept
  await generateReady(page)

  // The draft uses those details
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero).toContainText("Nature & Waterfalls", { timeout: 90_000 })
  await expect(hero).toContainText("2-day plan")
  await expect(page.locator('dl[aria-label="Trip stats"]')).toContainText("2 Days")

  // Personalize This Trip: Tourist Spots → Preferences, no Trip Details step, no Optimize My Route
  await hero.getByRole("button", { name: "Personalize This Trip" }).click()
  const steps = dlg.getByRole("list", { name: "Planner steps" }).getByRole("listitem")
  await expect(steps).toHaveText(["1Tourist Spots", "2Preferences"].map((t) => new RegExp(t.replace(/^(\d)/, "$1\\s*"))))
  await expect(dlg.getByRole("switch", { name: "Optimize My Route" })).toHaveCount(0)
  await expect(dlg.getByText("Automatically arrange the selected destinations")).toHaveCount(0)
  await shot(page, "243-b-personalize-two-steps")
  await throughDays(page) // #317
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await expect(dlg.getByRole("region", { name: "Trip Details" })).toHaveCount(0)
  await expect(dlg).toContainText("2 Days")
  await expect(dlg).toContainText("2 Adults")
  await dlg.getByRole("button", { name: /Back: Schedule & Visit Time/ }).click() // #317
  await expect(dlg.getByRole("region", { name: "Schedule & Visit Time" })).toBeVisible()
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.locator('dl[aria-label="Trip stats"]')).toContainText("2 Days", { timeout: 90_000 }) // details kept

  // Back to Itinerary: a white pill; the main Itinerary page, without the pop-up
  const back = hero.getByRole("button", { name: "Back to Itinerary" })
  await expect(back).toHaveCSS("background-color", "rgb(255, 255, 255)")
  await shot(page, "243-c-back-to-itinerary")
  await back.click()
  await expect(page.getByRole("button", { name: /Plan My Itinerary/ })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole("dialog")).toHaveCount(0)
})

test("#240 Add Transportation Route: one From, several To locations and ride types, one fare; Motorcycle added; no duplicates; Walking free", async ({ page }) => {
  test.skip(true, "superseded by #380: grouped routes, From/To checklists with a preview, and Save Selected Routes for missing fares (covered by the #380 test)")
  test.skip(!process.env.E2E_DEMO, "needs the Motorcycle ride type (demo database migration)")
  test.setTimeout(300_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/transport-routes/new`)
  const form = page.getByRole("form", { name: "Transportation Route" })
  await expect(form).toBeVisible({ timeout: 60_000 })
  await form.locator("#fromSpot").selectOption({ label: "Naawan Bus Terminal" })
  // To Location: searchable checklist with removable tags
  await form.locator("#toSpots").click()
  const toList = page.getByRole("listbox", { name: "To Location" })
  for (const name of ["Patag Hilltop Viewpoint (Sample)", "Tuburan Cold Spring Pool (Sample)"]) {
    await page.getByRole("textbox", { name: "Search To Location" }).fill(name.slice(0, 10))
    await toList.getByRole("option", { name }).click()
  }
  await page.keyboard.press("Escape")
  await expect(form.getByRole("group", { name: "To Location" })).toContainText("Patag Hilltop Viewpoint (Sample)")
  // Transport Type: Habal-habal, Bajaj, Motorcycle, Walking — no Tricycle, Jeepney or Van
  await form.locator("#transportTypes").click()
  const types = page.getByRole("listbox", { name: "Transport Type" })
  await expect(types.getByRole("option")).toHaveText(["Habal-habal", "Bajaj", "Motorcycle", "Walking"])
  await types.getByRole("option", { name: "Motorcycle" }).click()
  await types.getByRole("option", { name: "Walking" }).click()
  await page.keyboard.press("Escape")
  await form.getByLabel(/Fare Price/).fill("40")
  await expect(form).toContainText("Walking is free")
  await shot(page, "240-a-add-route")
  await form.getByRole("button", { name: "Save Transportation Route" }).click()
  await expect(form.getByRole("status")).toContainText("4 fare routes saved", { timeout: 60_000 }) // 2 destinations × 2 rides
  // Listed: Motorcycle at ₱40, Walking free
  await page.goto(`${BASE}/admin/transport-routes?search=Patag`)
  const table = page.getByRole("table").first()
  await expect(table.getByRole("row", { name: /Naawan Bus Terminal.*Patag Hilltop.*Motorcycle/ })).toContainText("₱40", { timeout: 60_000 })
  await expect(table.getByRole("row", { name: /Naawan Bus Terminal.*Patag Hilltop.*Walking/ })).toContainText("₱0")
  await shot(page, "240-b-routes-listed")
  // Saving the same again: no duplicates, nothing overwritten
  await page.goto(`${BASE}/admin/transport-routes/new`)
  await form.locator("#fromSpot").selectOption({ label: "Naawan Bus Terminal" })
  await form.locator("#toSpots").click()
  await page.getByRole("textbox", { name: "Search To Location" }).fill("Patag")
  await page.getByRole("listbox", { name: "To Location" }).getByRole("option", { name: "Patag Hilltop Viewpoint (Sample)" }).click()
  await page.keyboard.press("Escape")
  await form.locator("#transportTypes").click()
  await page.getByRole("listbox", { name: "Transport Type" }).getByRole("option", { name: "Motorcycle" }).click()
  await page.keyboard.press("Escape")
  await form.getByLabel(/Fare Price/).fill("99")
  await form.getByRole("button", { name: "Save Transportation Route" }).click()
  await expect(form.getByRole("alert")).toContainText("This transportation fare route already exists.", { timeout: 60_000 }) // #332
  // The Travel Guide editor offers the same ride types
  await page.goto(`${BASE}/admin/travel-guides/new`)
  await expect(page.getByRole("checkbox", { name: "Motorcycle" })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("checkbox", { name: "Van" })).toHaveCount(0)
})

test("#244 homepage: sunset hero, search, Plan My Itinerary opens the three options, real numbers, feedback pop-up, Tourist Spots next; navbar order without Register", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "feedback rating and type need the demo database migration")
  test.setTimeout(300_000)
  await page.goto(`${BASE}/`)
  // Navigation: Itinerary first, Map last; no Sign In or Register; Itinerary not highlighted on Home
  const nav = page.getByRole("navigation", { name: "Main navigation" })
  await expect(nav.getByRole("link")).toHaveText(["Itinerary", "Tourist Spots", "Dining", "Accommodation", "Events", "Map"], { timeout: 60_000 })
  await expect(page.locator("header").getByRole("link", { name: /Sign In/ })).toHaveCount(0) // (#264 brought Register back)
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(0)
  // Hero: heading, description, button without icons; old sections gone
  const hero = page.getByRole("region", { name: "Plan your Naawan trip" })
  await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Plan your Naawan trip")
  await expect(hero).toContainText("Plan · Explore · Experience")
  await expect(hero.getByRole("link", { name: "Plan My Itinerary" })).toBeVisible() // (#264 restyled it with icons)
  for (const gone of ["Featured Destinations", "Share Your Feedback", "Explore Naawan", "Plan Your Visit in 3 Simple Steps"]) await expect(page.getByRole("region", { name: gone })).toHaveCount(0)
  await expect(page.getByRole("navigation", { name: "Quick navigation" })).toHaveCount(0)
  // The numbers come from the records
  const stats = hero.getByRole("definition")
  await expect(stats).toHaveCount(4)
  for (const t of await stats.allInnerTexts()) expect(t).toMatch(/^[\d.,]+$/)
  await page.waitForTimeout(800)
  await shot(page, "244-a-hero")

  // Search: suggestions from published destinations; Enter opens the spot
  const search = page.getByRole("combobox", { name: "Search destination" })
  await search.fill("falls")
  await expect(page.getByRole("listbox", { name: "Search results" }).getByRole("option").first()).toBeVisible()
  await shot(page, "244-b-search")
  await search.fill("zzzz")
  await expect(page.getByRole("listbox", { name: "Search results" })).toContainText("No results found")
  await search.fill("Kanapulan")
  await search.press("Enter")
  await page.waitForURL(/\/destinations\/kanapulan-falls/, { timeout: 60_000 })

  // Feedback pop-up: optional stars, a required type, 500 characters with a counter
  await page.goto(`${BASE}/`)
  await page.getByRole("button", { name: "Naawan Tourism Feedback" }).click()
  const fb = page.getByRole("dialog")
  await expect(fb).toContainText("Share your experience, suggestions, or concerns about Naawan Tourism.")
  await expect(fb.getByRole("button", { name: "Submit Feedback" })).toBeDisabled()
  await fb.getByRole("radio", { name: "4 stars" }).click()
  await fb.getByRole("radio", { name: "Concern" }).check()
  const message = `The trail sign near the falls is missing. ${Date.now().toString(36)}`
  await fb.getByLabel("Your Feedback").fill(message)
  await expect(fb).toContainText(`${message.length} / 500`)
  await shot(page, "244-c-feedback-popup")
  await fb.getByRole("button", { name: "Submit Feedback" }).click()
  await expect(fb.getByRole("status")).toContainText("Thank you", { timeout: 60_000 })
  await fb.getByRole("button", { name: "Close" }).first().click()

  // (#264: the Tourist Spots screen below the hero was removed; scrolling down opens the Itinerary page)

  // Plan My Itinerary → the Itinerary page with the three options; the navigation still works
  await page.goto(`${BASE}/`)
  await page.getByRole("link", { name: "Plan My Itinerary" }).click()
  await page.waitForURL(/\/itinerary/, { timeout: 60_000 })
  await expect(page.getByRole("dialog").getByRole("article")).toHaveCount(3, { timeout: 60_000 })
  await shot(page, "244-e-itinerary-options")
  await page.locator("header").getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Dining" }).click()
  await page.waitForURL(/\/dining/, { timeout: 60_000 })
  await expect(page.getByRole("dialog")).toHaveCount(0)

  // The admin sees the type and rating
  await adminLogin(page)
  await page.goto(`${BASE}/admin/tourism-feedback`)
  const item = page.getByRole("listitem").filter({ hasText: message })
  await expect(item).toContainText("Concern", { timeout: 60_000 })
  await expect(item.getByLabel("4 of 5 stars")).toBeVisible()

  // Phone: everything fits
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/`)
  await expect(page.getByRole("link", { name: "Plan My Itinerary" })).toBeVisible({ timeout: 60_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await page.waitForTimeout(600)
  await shot(page, "244-f-phone")
})

test("#159 Events Management: create an event with its own schedule, publication window, venue, organizer and fee; public list by category and details with the map; no Things to Do link", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "needs the Events Management migration (demo database)")
  test.setTimeout(400_000)
  const title = `Naawan Kite Festival ${Date.now().toString(36)}`
  const day = (n: number) => new Date(Date.now() + n * 86_400_000 + 8 * 3600_000).toISOString().slice(0, 10)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/events-ads`)
  await expect(page.getByRole("heading", { level: 1, name: "Events Management" })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("navigation", { name: "Event status" }).getByRole("button")).toHaveText([/^All/, /^Upcoming/, /^Ongoing/, /^Completed/, /^Archived/])
  await shot(page, "159-a-events-management")

  await page.getByRole("button", { name: "Add Event" }).click()
  const dlg = page.getByRole("dialog", { name: "Create Event" })
  await expect(dlg.getByText(/Event \/ Activity|Select an activity/)).toHaveCount(0) // no Things to Do dependency
  await dlg.getByPlaceholder("e.g., Araw ng Naawan Town Fiesta").fill(title)
  await dlg.getByPlaceholder("Provide details about the event…").fill("Colorful kites over the boulevard, with a kite-making corner for kids.")
  await dlg.getByRole("combobox").first().selectOption("FESTIVAL")
  await dlg.getByPlaceholder("e.g., Municipality of Naawan").fill("Naawan Tourism Office")
  await dlg.getByRole("radio", { name: "Paid" }).click()
  await dlg.getByLabel("Entrance fee amount").fill("50")
  await dlg.getByLabel("Upload event image").setInputFiles("public/demo/placeholders/event-1.jpg")
  await expect(dlg.getByRole("img", { name: "Event image 1" })).toBeVisible({ timeout: 60_000 }) // (#266: several images)
  await dlg.getByLabel("Event start date").fill(day(5)); await dlg.getByLabel("Event start time").fill("08:00")
  await dlg.getByLabel("Event end date").fill(day(6)); await dlg.getByLabel("Event end time").fill("17:00")
  await dlg.getByLabel("Publish start date").fill(day(0)); await dlg.getByLabel("Publish start time").fill("00:00") // #384: today, not a past date
  await dlg.getByLabel("Publish end date").fill(day(6)); await dlg.getByLabel("Publish end time").fill("18:00")
  await dlg.getByPlaceholder("e.g., Naawan Town Plaza").fill("Naawan Boulevard")
  await dlg.getByPlaceholder("Naawan, Misamis Oriental").fill("Brgy. Poblacion, Naawan, Misamis Oriental")
  await shot(page, "159-b-create-event", true)
  // The event can't end before it starts
  await dlg.getByLabel("Event end date").fill(day(4))
  await expect(dlg.getByRole("button", { name: "Save Event" })).toBeDisabled() // #364
  await expect(dlg.getByRole("alert")).toContainText(/can't be earlier than the start date|must be later than its start/) // (#266 wording)
  await dlg.getByLabel("Event end date").fill(day(6))
  await dlg.getByRole("button", { name: "Save Event" }).click()
  await expect(dlg).toHaveCount(0, { timeout: 60_000 })
  const row = page.getByRole("row", { name: new RegExp(title) })
  await expect(row).toContainText("Festival")
  await expect(row).toContainText("Upcoming")

  // Public: listed under Festival, with venue and fee; its details show the organizer and schedule
  await page.goto(`${BASE}/events?category=FESTIVAL`)
  const card = page.getByRole("link", { name: title })
  await expect(card).toContainText("Naawan Boulevard", { timeout: 60_000 })
  await expect(card).toContainText("₱50.00")
  await shot(page, "159-c-public-events")
  await card.click()
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 60_000 })
  const details = page.locator('dl[aria-label="Event details"]')
  await expect(details).toContainText(/8:00\s?AM – /) // start – end time (#330)
  await expect(details).toContainText("Organizer: Naawan Tourism Office")
  await expect(page.getByRole("region", { name: "Event Location" }).getByRole("link", { name: /View on Map/ })).toBeVisible()
  await shot(page, "159-d-event-details")

  // Publication is separate: not yet published → not public
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: `Edit ${title}` }).click()
  const edit = page.getByRole("dialog", { name: "Edit Event" })
  await edit.getByLabel("Publish start date").fill(day(3))
  await edit.getByRole("button", { name: "Save Event" }).click()
  await expect(edit).toHaveCount(0, { timeout: 60_000 })
  await page.goto(`${BASE}/events`)
  await expect(page.getByRole("link", { name: title })).toHaveCount(0)
  // Clean up
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: `Delete ${title}` }).click()
  await confirmPanel(page, "Delete Event")
  await expect(page.getByRole("row", { name: new RegExp(title) })).toHaveCount(0, { timeout: 30_000 })
})

test("#246 Things to Do approval: manager adds an activity (Pending), Admin rejects with Other reason, manager corrects and resubmits, Admin approves, it shows publicly, manager soft-deletes it", async ({ page, browser }) => {
  test.skip(!process.env.E2E_DEMO, "uses a sample spot's manager on the demo database")
  test.setTimeout(300_000)
  const spot = { slug: "mapulog-pine-ridge-campsite-sample", name: "Mapulog Pine Ridge Campsite (Sample)" }
  const name = `Stargazing Night E2E ${Date.now() % 100000}`
  const settle = () => page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))

  // ── Manager: simplified Add Activity form ──
  const mctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const mgr = await mctx.newPage()
  const msettle = () => mgr.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await mgr.goto(`${BASE}/admin/login`)
  await mgr.locator('input[type="email"]').first().fill(`manager.${spot.slug}@demo.lakbaynaawan.ph`)
  await mgr.locator('input[type="password"]').first().fill(process.env.E2E_ADMIN_PASSWORD!)
  await mgr.locator('button[type="submit"]').first().click()
  await mgr.waitForURL(/\/manager/, { timeout: 60_000 })
  await mgr.getByRole("link", { name: "Things to Do", exact: true }).click()
  await expect(mgr.getByRole("heading", { level: 1, name: "Things to Do Management" })).toBeVisible({ timeout: 60_000 })
  await mgr.getByRole("button", { name: "Add Activity" }).click()
  const form = mgr.getByRole("form", { name: "Add Activity" })
  for (const f of ["Activity Name", "Description", "Entrance / Access Information", "Best Time to Visit", "Visitor Tips"]) await expect(form.getByLabel(f)).toBeVisible()
  await expect(form.getByText("Activity Photos")).toBeVisible()
  for (const removed of ["What to Expect", "Suitable For", "What to Bring", "Safety Reminders", "Thing to Do Category", "Status"]) await expect(mgr.getByRole("dialog").getByText(removed, { exact: true })).toHaveCount(0)
  await form.locator("#ttdName").fill(name)
  await form.locator("#offeringPhotos").setInputFiles("public/demo/placeholders/nature-1.jpg")
  await expect(form.getByRole("img", { name: "Activity photo 1" })).toBeVisible({ timeout: 60_000 })
  await form.locator("#ttdDescription").fill("Lie back on the ridge and watch the stars with no city lights around.")
  await form.locator("#ttdAccess").fill("₱100 per person")
  await form.locator("#ttdBestTime").fill("Clear nights, 8 PM onwards")
  await form.locator("#ttdTips").fill("Bring a jacket and a mat. Stay inside the marked area.")
  await imagesLoaded(mgr)
  await msettle()
  await mgr.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-a-manager-add-activity.png` })
  await form.getByRole("button", { name: "Submit for Approval" }).click()
  await expect(mgr.getByRole("dialog")).toBeHidden({ timeout: 60_000 })
  const mrow = mgr.getByRole("row", { name: `Open ${name}` })
  await expect(mrow).toContainText("Pending Approval", { timeout: 60_000 })
  await expect(mgr.getByRole("button", { name: /^View/ })).toHaveCount(0) // rows are clickable, no View buttons
  await mgr.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-b-manager-list-pending.png` })

  // Not public while pending
  await page.goto(`${BASE}/destinations/${spot.slug}`)
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("link", { name: `${name} at ${spot.name}` })).toHaveCount(0)

  // ── Admin: review list, details panel, Reject with "Other reason" ──
  await adminLogin(page)
  await page.goto(`${BASE}/admin/activities?highlight=never`)
  await expect(page.getByRole("heading", { level: 1, name: "Things to Do – Activity Review" })).toBeVisible({ timeout: 60_000 })
  // #386: no summary cards
  await page.getByRole("combobox", { name: "Status" }).selectOption("PENDING")
  await page.getByRole("row", { name: `Open ${name}` }).click()
  const details = page.getByRole("dialog")
  await expect(details.getByText("Activity Details")).toBeVisible()
  await expect(details.getByText(`Tourist Spot: ${spot.name}`)).toBeVisible()
  await expect(details.getByText(/Submitted by: Demo Manager/)).toBeVisible()
  await expect(details.getByRole("button", { name: /Edit|Delete/ })).toHaveCount(0) // the Admin can't edit or delete
  await settle()
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-c-admin-review-details.png` })
  await details.getByRole("button", { name: "Reject" }).click()
  const reject = page.getByRole("dialog")
  await expect(reject.getByText("Reject Activity")).toBeVisible()
  const confirmBtn = reject.getByRole("button", { name: "Confirm Rejection" })
  await expect(confirmBtn).toBeDisabled()
  await reject.getByRole("radio", { name: "Other reason" }).check()
  await expect(reject.locator("#otherReason")).toBeVisible() // required text field
  await expect(confirmBtn).toBeDisabled()
  await reject.locator("#otherReason").fill("Please add the campsite's curfew and who to contact at night.")
  await expect(confirmBtn).toBeEnabled()
  await settle()
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-d-admin-reject-other-reason.png` })
  await confirmBtn.click()
  await expect(page.getByRole("dialog")).toBeHidden({ timeout: 60_000 })
  await page.getByRole("combobox", { name: "Status" }).selectOption("")
  await expect(page.getByRole("row", { name: `Open ${name}` })).toContainText("Rejected", { timeout: 60_000 })

  // ── Manager: notified; sees the reason in the details panel; Edit Activity there resubmits ──
  await mgr.goto(`${BASE}/manager/activities`)
  await expect(mrow).toContainText("Rejected", { timeout: 60_000 })
  await mrow.click()
  const md = mgr.getByRole("dialog")
  await expect(md.getByRole("note", { name: "Admin's Rejection Reason" })).toContainText("curfew")
  await expect(md.getByRole("button", { name: /Resubmit/ })).toHaveCount(0) // no separate Edit & Resubmit
  await msettle()
  await mgr.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-e-manager-rejected-details.png` })
  await md.getByRole("button", { name: "Edit Activity" }).click()
  const edit = mgr.getByRole("form", { name: "Edit Activity" })
  await expect(edit.locator("#ttdName")).toHaveValue(name)
  await expect(edit.getByRole("img", { name: "Activity photo 1" })).toBeVisible()
  await edit.locator("#ttdTips").fill("Bring a jacket and a mat. Campsite curfew is 10 PM; call the caretaker for help at night.")
  await msettle()
  await mgr.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-f-manager-edit-resubmit.png` })
  await edit.getByRole("button", { name: "Submit for Approval" }).click()
  await expect(mgr.getByRole("dialog")).toBeHidden({ timeout: 60_000 })
  await expect(mrow).toContainText("Pending Approval", { timeout: 60_000 })

  // ── Admin approves (opened from the notification link) ──
  await page.goto(`${BASE}/admin/notifications`)
  await expect(page.getByText("Rejected Activity Corrected and Resubmitted").first()).toBeVisible({ timeout: 60_000 })
  await page.goto(`${BASE}/admin/activities`)
  await page.getByRole("row", { name: `Open ${name}` }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Approve" }).click()
  await expect(page.getByRole("dialog")).toBeHidden({ timeout: 60_000 })
  await expect(page.getByRole("row", { name: `Open ${name}` })).toContainText("Approved", { timeout: 60_000 })
  await page.getByRole("row", { name: `Open ${name}` }).scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-g-admin-approved.png` })

  // ── Public: shown on the tourist spot, no category, opens its own page ──
  await page.goto(`${BASE}/destinations/${spot.slug}`)
  const card = page.getByRole("link", { name: `${name} at ${spot.name}` })
  await card.scrollIntoViewIfNeeded({ timeout: 60_000 })
  await imagesLoaded(page)
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-h-public-things-to-do.png` })
  await card.click()
  await expect(page).toHaveURL(new RegExp(`/destinations/${spot.slug}/things-to-do/[^/]+$`), { timeout: 60_000 })
  const publicUrl = page.url()
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 60_000 })
  for (const h of ["About This Activity", "Entrance / Access Information", "Best Time to Visit", "Visitor Tips"]) await expect(page.getByRole("heading", { name: h })).toBeVisible()
  await imagesLoaded(page)
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-i-public-activity-page.png`, fullPage: true })

  // ── Manager: soft delete from the list with the confirmation popup ──
  await mgr.goto(`${BASE}/manager/activities`)
  await mgr.getByRole("button", { name: `Delete ${name}` }).click()
  const del = mgr.getByRole("dialog")
  await expect(del.getByText("Delete Activity?")).toBeVisible()
  await expect(del.getByText("Are you sure you want to delete this activity? It will no longer appear on the public website or in your active activity list.")).toBeVisible()
  await msettle()
  await mgr.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-j-manager-delete-confirm.png` })
  await confirmPanel(mgr, "Delete Activity")
  await expect(mgr.getByRole("row", { name: `Open ${name}` })).toHaveCount(0, { timeout: 60_000 })
  await page.goto(publicUrl)
  await expect(page.getByText("Page Not Found")).toBeVisible({ timeout: 60_000 }) // hidden from the public at once
  await page.goto(`${BASE}/admin/activities`)
  await expect(page.getByRole("row", { name: `Open ${name}` })).toHaveCount(0, { timeout: 60_000 })

  // Old category links still land on the activity's new page
  await page.goto(`${BASE}/activities/camping/${spot.slug}`)
  await expect(page).toHaveURL(new RegExp(`/destinations/${spot.slug}(/things-to-do/[^/]+|#things-to-do)$`), { timeout: 60_000 })

  // Mobile
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/admin/activities`)
  await expect(page.getByRole("table", { name: "Activities to review" })).toBeVisible({ timeout: 60_000 })
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-k-admin-mobile.png` })
  await mgr.setViewportSize({ width: 390, height: 844 })
  await mgr.reload()
  await expect(mgr.getByRole("heading", { level: 1, name: "Things to Do Management" })).toBeVisible({ timeout: 60_000 })
  await mgr.screenshot({ path: `${process.env.EVIDENCE_DIR}/246-l-manager-mobile.png` })
  await mctx.close()
})

test("#264 homepage: Register back in the navigation, text-only menu, one screen with nothing below, scrolling down opens Itinerary, new Plan My Itinerary button", async ({ page }) => {
  test.setTimeout(240_000)
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto(`${BASE}/`)
  const header = page.locator("header")
  const nav = header.getByRole("navigation", { name: "Main navigation" })
  await expect(nav.getByRole("link")).toHaveText(["Itinerary", "Tourist Spots", "Dining", "Accommodation", "Events", "Map"], { timeout: 60_000 })
  await expect(nav.locator("svg")).toHaveCount(0) // text labels only
  const register = header.getByRole("link", { name: "Register", exact: true })
  await expect(register).toBeVisible()
  await expect(register.locator("svg")).toHaveCount(0)
  // The CTA: icon, label, arrow; still "Plan My Itinerary"
  const plan = page.getByRole("link", { name: "Plan My Itinerary" })
  await expect(plan).toHaveText("Plan My Itinerary")
  await expect(plan.locator("svg")).toHaveCount(2)
  // One screen: no Tourist Spots section, no footer
  await expect(page.getByRole("region", { name: "Tourist Spots" })).toHaveCount(0)
  await expect(page.locator("footer")).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 2)).toBe(true)
  await page.waitForTimeout(800)
  await shot(page, "264-a-homepage-one-screen")
  await plan.scrollIntoViewIfNeeded()
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/264-b-plan-my-itinerary-button.png`, clip: (await plan.boundingBox().then((b) => ({ x: b!.x - 40, y: b!.y - 30, width: b!.width + 80, height: b!.height + 60 }))) })

  // Scrolling down (mouse wheel) opens the Itinerary page
  await page.mouse.move(700, 450)
  await page.mouse.wheel(0, 400)
  await page.waitForURL(/\/itinerary$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible({ timeout: 60_000 })
  await shot(page, "264-c-scroll-opens-itinerary")
  // The keyboard too
  await page.goto(`${BASE}/`)
  await expect(plan).toBeVisible({ timeout: 60_000 })
  await page.keyboard.press("PageDown")
  await page.waitForURL(/\/itinerary$/, { timeout: 60_000 })

  // Register opens the establishment application
  await page.goto(`${BASE}/`)
  await header.getByRole("link", { name: "Register", exact: true }).click()
  await page.waitForURL(/\/register$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { name: "Register Your Establishment" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "264-d-register-page")
  // Other pages keep their footer
  await expect(page.locator("footer")).toBeVisible()

  // Phone: menu has Register, text only; swiping up on the homepage opens Itinerary
  const ctx = await page.context().browser()!.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/`)
  await expect(m.getByRole("link", { name: "Plan My Itinerary" })).toBeVisible({ timeout: 60_000 })
  expect(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await m.waitForTimeout(800)
  await m.screenshot({ path: `${process.env.EVIDENCE_DIR}/264-e-phone-homepage.png` })
  await m.getByRole("button", { name: "Open navigation menu" }).click()
  const mnav = m.getByRole("navigation", { name: "Mobile navigation" })
  await expect(mnav.getByRole("link", { name: "Register" })).toBeVisible()
  await expect(mnav.locator("svg")).toHaveCount(0)
  await m.waitForTimeout(500)
  await m.screenshot({ path: `${process.env.EVIDENCE_DIR}/264-f-phone-menu-register.png` })
  await m.getByRole("button", { name: "Close navigation menu" }).click()
  await expect(mnav).toBeHidden()
  // Swipe up (touch events) at the bottom of the homepage
  await m.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await m.evaluate(() => {
    const t = (y: number) => new Touch({ identifier: 1, target: document.body, clientX: 200, clientY: y })
    document.body.dispatchEvent(new TouchEvent("touchstart", { touches: [t(600)], changedTouches: [t(600)], bubbles: true }))
    document.body.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [t(300)], bubbles: true }))
  })
  await m.waitForURL(/\/itinerary$/, { timeout: 60_000 })
  await ctx.close()
})

test("#265 itinerary: no My Saved Itineraries button; Route Order Preference (Nearby First / Farthest First from Naawan Bus Terminal) replaces Save Money / Save Time; Ready-Made: Theme → Trip Details → Route Order → Generate My Itinerary", async ({ page }) => {
  test.setTimeout(360_000)
  const stopNames = () => page.locator('[aria-label^="More options for "]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!.replace("More options for ", "")))

  // The Itinerary page: Plan My Itinerary only
  await page.goto(`${BASE}/itinerary`)
  await expect(page.getByRole("button", { name: /Plan My Itinerary/ })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("link", { name: "My Saved Itineraries" })).toHaveCount(1) // back beside Plan My Itinerary since #321
  await shot(page, "265-a-itinerary-page")
  // The three choices stay; the spots card mentions the new preference
  await page.getByRole("button", { name: /Plan My Itinerary/ }).click()
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("article")).toHaveCount(3)
  await expect(dlg.getByRole("article", { name: "Choose My Tourist Spots" })).toContainText("Nearby First or Farthest First")
  await expect(dlg).not.toContainText(/Save Money|Save Time/)

  // Ready-Made: Theme → Trip Details → Route Order Preference → Generate My Itinerary
  await dlg.getByRole("article", { name: "Ready-Made Itinerary" }).getByRole("button", { name: /Continue/ }).click()
  await dlg.getByRole("button", { name: /Complete Tourism Circuit — select theme/ }).click({ timeout: 60_000 })
  await expect(dlg.getByRole("heading", { name: "Trip Details" })).toBeVisible()
  await expect(dlg.getByLabel("Starting Point")).toHaveValue("bus-terminal")
  await expect(dlg.getByRole("button", { name: /Generate/ })).toHaveCount(0) // generate moved to the next pop-up
  await dlg.getByRole("button", { name: "Next" }).click()
  await expect(dlg.getByRole("heading", { name: "Route Order Preference" })).toBeVisible()
  await expect(dlg).toContainText("Choose how your destinations should be arranged.")
  await expect(dlg.getByRole("radio", { name: "Nearby First" })).toHaveAttribute("aria-checked", "true")
  await expect(dlg.getByRole("radio", { name: "Farthest First" })).toContainText("farthest to nearest from Naawan Bus Terminal")
  await expect(dlg).toContainText("The selected option updates route order, travel time, and transportation costs.")
  await page.waitForTimeout(400)
  await shot(page, "265-b-route-order-preference")
  // Back returns to Trip Details, Next comes back
  await dlg.getByRole("button", { name: "Back" }).click()
  await expect(dlg.getByRole("heading", { name: "Trip Details" })).toBeVisible()
  await dlg.getByRole("button", { name: "Next" }).click()
  await dlg.getByRole("button", { name: "Generate My Itinerary" }).click()
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero).toContainText("Complete Tourism Circuit", { timeout: 90_000 })
  const nearby = await stopNames()
  expect(nearby.length).toBeGreaterThan(1)
  await expect(page.locator('dl[aria-label="Trip stats"]')).toContainText("Nearby First")
  await shot(page, "265-c-ready-made-nearby-first")

  // Personalize This Trip: Preferences without the old Travel Priority (or a route order picker)
  await hero.getByRole("button", { name: "Personalize This Trip" }).click()
  await throughDays(page) // #317
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click({ timeout: 60_000 })
  await expect(dlg.getByRole("region", { name: "Preferred Transportation" })).toBeVisible()
  await expect(dlg.getByRole("region", { name: /Travel Priority|Route Order Preference/ })).toHaveCount(0)
  await expect(dlg).not.toContainText(/Save Money|Save Time/)
  await shot(page, "265-d-personalize-no-priority")
  await page.keyboard.press("Escape")

  // Same theme, Farthest First: the same places in the reverse order
  await openPlanner(page, "Ready-Made Itinerary")
  await dlg.getByRole("button", { name: /Complete Tourism Circuit — select theme/ }).click({ timeout: 60_000 })
  await generateReady(page, "Farthest First")
  await expect(page.locator('dl[aria-label="Trip stats"]')).toContainText("Farthest First", { timeout: 90_000 })
  const farthest = await stopNames()
  expect(farthest).toEqual([...nearby].reverse())
  await shot(page, "265-e-ready-made-farthest-first")

  // Choose My Tourist Spots: Nearby First / Farthest First where Save Money / Save Time were
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "BEAT Naawan Resort", "Mahanggob Water Park"])
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  const pref = dlg.getByRole("region", { name: "Route Order Preference" })
  await expect(pref.getByRole("radio")).toHaveText([/Nearby First/, /Farthest First/])
  await expect(dlg).not.toContainText(/Save Money|Save Time/)
  await pref.getByRole("radio", { name: "Farthest First" }).click()
  await shot(page, "265-f-customize-route-order")
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.locator('dl[aria-label="Trip stats"]')).toContainText("Farthest First", { timeout: 90_000 })
  const custom = await stopNames()
  expect(custom.slice().sort()).toEqual(["BEAT Naawan Resort", "Kanapulan Falls", "Mahanggob Water Park"])
  await imagesLoaded(page)
  await shot(page, "265-g-customize-farthest-first")
})

test("#266 Events: same-day and past-midnight schedules, an end not later than the start is an error, Back to Events instead of the breadcrumb, several images with a primary one, full-screen viewing, one title style", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "needs the event images migration (demo database)")
  test.setTimeout(400_000)
  const id = Date.now().toString(36)
  // Pasted "styled" letters (as from social media) are stored as plain text
  const styled = `𝐂𝐡𝐫𝐢𝐬𝐭𝐦𝐚𝐬 𝐋𝐢𝐠𝐡𝐭𝐢𝐧𝐠 ${id}`
  const title = `Christmas Lighting ${id}`
  const day = (n: number) => new Date(Date.now() + n * 86_400_000 + 8 * 3600_000).toISOString().slice(0, 10)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: "Add Event" }).click({ timeout: 60_000 })
  const dlg = page.getByRole("dialog", { name: "Create Event" })
  await dlg.getByPlaceholder("e.g., Araw ng Naawan Town Fiesta").fill(styled)
  await dlg.getByPlaceholder("Provide details about the event…").fill("The town hall lights up for Christmas, followed by fireworks over Naawan.")
  await dlg.getByRole("combobox").first().selectOption("FESTIVAL")
  await dlg.getByPlaceholder("e.g., Municipality of Naawan").fill("Municipality of Naawan")
  await dlg.getByPlaceholder("e.g., Naawan Town Plaza").fill("Naawan Town Hall Ground")
  await dlg.getByPlaceholder("Naawan, Misamis Oriental").fill("Brgy. Poblacion, Naawan, Misamis Oriental")
  // Several images; the second one is made primary
  await dlg.getByLabel("Upload event image").setInputFiles(["public/demo/placeholders/event-1.jpg", "public/demo/placeholders/event-2.jpg", "public/demo/placeholders/heritage-1.jpg"])
  await expect(dlg.getByRole("list", { name: "Event images" }).getByRole("img")).toHaveCount(3, { timeout: 90_000 })
  await dlg.getByRole("button", { name: "Make image 2 primary" }).click()
  await expect(dlg.getByRole("list", { name: "Event images" }).getByRole("listitem").first()).toContainText("Primary")
  // Same date, end time earlier than the start: an error
  await dlg.getByLabel("Event start date").fill(day(5)); await dlg.getByLabel("Event start time").fill("19:00")
  await dlg.getByLabel("Event end date").fill(day(5)); await dlg.getByLabel("Event end time").fill("18:00")
  await dlg.getByLabel("Publish start date").fill(day(0)); await dlg.getByLabel("Publish start time").fill("00:00") // #384: today, not a past date
  await dlg.getByLabel("Publish end date").fill(day(6)); await dlg.getByLabel("Publish end time").fill("23:00")
  await expect(dlg.getByRole("button", { name: "Save Event" })).toBeDisabled() // #364: can't be saved
  await expect(dlg.getByRole("alert").first()).toContainText(/must be later than/) // #331: also shown as you pick
  await shot(page, "266-a-end-before-start-error")
  // 7:00 PM – 12:00 AM: midnight, accepted
  await dlg.getByLabel("Event end time").fill("00:00")
  await expect(dlg.getByRole("note")).toContainText("Ends at midnight — 12:00 AM on")
  await dlg.getByRole("note").scrollIntoViewIfNeeded()
  await shot(page, "266-b-ends-at-midnight-accepted")
  await dlg.getByRole("button", { name: "Save Event" }).click()
  await expect(dlg).toHaveCount(0, { timeout: 60_000 })
  // Same-day event (7:00 PM – 11:00 PM) is accepted too
  await page.getByRole("button", { name: `Edit ${title}` }).click()
  const edit = page.getByRole("dialog", { name: "Edit Event" })
  await expect(edit.getByRole("list", { name: "Event images" }).getByRole("img")).toHaveCount(3, { timeout: 60_000 })
  // Ending at midnight on the start date opens as a Same-Day Event (#330); the end date then follows the start
  if (!(await edit.getByLabel(/Same-Day Event/).isChecked())) await edit.getByLabel("Event end date").fill(day(5))
  await edit.getByLabel("Event end time").fill("23:00")
  await edit.getByRole("button", { name: "Save Event" }).click()
  await expect(edit).toHaveCount(0, { timeout: 60_000 })

  // Public list: plain title, same style as the other cards
  await page.goto(`${BASE}/events`)
  const card = page.getByRole("link", { name: title })
  await expect(card).toBeVisible({ timeout: 60_000 })
  await expect(page.getByText(styled)).toHaveCount(0)
  const fonts = await page.locator("main a[href^='/events/'] h2").evaluateAll((hs) => hs.map((h) => { const c = getComputedStyle(h); return `${c.fontFamily}|${c.fontSize}|${c.fontWeight}` }))
  expect(new Set(fonts).size).toBe(1)
  await imagesLoaded(page)
  await shot(page, "266-c-event-cards-same-title-style")

  // Details: Back to Events (no breadcrumb), gallery, full screen with close
  await card.click()
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Back to Events" })).toBeVisible()
  await expect(page.getByRole("list", { name: "Event image thumbnails" }).getByRole("button")).toHaveCount(3)
  await imagesLoaded(page)
  await shot(page, "266-d-event-details-gallery")
  await page.getByRole("button", { name: "Show image 3" }).click()
  await page.getByRole("button", { name: /full screen/ }).first().click()
  const viewer = page.getByRole("dialog", { name: "Photo viewer" }) // #313: the system's one viewer
  await expect(viewer).toBeVisible()
  await expect(viewer.locator("img")).toHaveClass(/object-contain/) // the whole image, not cropped
  await expect(viewer).toContainText("3 / 3")
  await viewer.getByRole("button", { name: "Next photo" }).first().click()
  await expect(viewer).toContainText("1 / 3")
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/266-e-full-screen-image.png` })
  await viewer.getByRole("button", { name: "Close photo viewer" }).click()
  await expect(viewer).toHaveCount(0)
  // An event pinned on the map: the map doesn't show through the full-screen view (found live)
  await page.goto(`${BASE}/events/demo913b59b5f69048bd95622`)
  const map = page.locator('[aria-label^="Map showing"]')
  await expect(map).toBeVisible({ timeout: 60_000 })
  await page.getByRole("button", { name: /full screen/ }).first().click()
  await expect(page.getByRole("dialog", { name: "Photo viewer" })).toBeVisible() // #313
  const mapBox = (await map.boundingBox())!
  // The map's area looks the same whether the map is there or hidden: nothing of it shows on top
  await page.waitForTimeout(1000)
  const clip = { x: mapBox.x, y: mapBox.y, width: mapBox.width, height: mapBox.height }
  const withMap = await page.screenshot({ clip })
  await map.evaluate((el) => { (el as HTMLElement).style.visibility = "hidden" })
  const withoutMap = await page.screenshot({ clip })
  await map.evaluate((el) => { (el as HTMLElement).style.visibility = "" })
  expect(withMap.equals(withoutMap)).toBe(true)
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/266-g-full-screen-covers-the-map.png` })
  await page.keyboard.press("Escape")
  await page.goto(`${BASE}/events`)
  await page.getByRole("link", { name: title }).first().click()
  await expect(page.getByRole("link", { name: "Back to Events" })).toBeVisible({ timeout: 60_000 })
  await page.getByRole("link", { name: "Back to Events" }).click()
  await page.waitForURL(/\/events$/, { timeout: 60_000 })

  // Clean up
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: `Delete ${title}` }).click()
  await confirmPanel(page, "Delete Event")
  await expect(page.getByRole("row", { name: new RegExp(title) })).toHaveCount(0, { timeout: 30_000 })
})

test("#268 Admin & Manager sidebar: dropdowns collapsed after login, a submenu opens only when its parent is clicked and closes on a second click", async ({ page, browser }) => {
  test.skip(!process.env.E2E_DEMO, "signs in a sample manager (demo database)")
  test.setTimeout(240_000)
  // Admin: a fresh login
  await page.goto(`${BASE}/admin/login`)
  await page.locator('input[type="email"]').first().fill(process.env.E2E_ADMIN_EMAIL!)
  await page.locator('input[type="password"]').first().fill(process.env.E2E_ADMIN_PASSWORD!)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 60_000 })
  const nav = page.locator("aside nav")
  const groups = ["Establishments", "Itinerary Management", "Visitors & Reviews", "Reports", "System"]
  await expect(nav.getByRole("link", { name: "Dashboard" })).toBeVisible({ timeout: 60_000 })
  for (const g of groups) await expect(nav.getByRole("button", { name: new RegExp(`^${g.replace("&", "\\&")}`) })).toHaveAttribute("aria-expanded", "false")
  for (const sub of [/^Applications/, /^Tourist Spots/, "Transport Fare Routes", "Naawan Tourism Feedback", "Audit Logs"]) await expect(nav.getByRole("link", { name: sub })).toHaveCount(0)
  await expect(page.getByRole("region", { name: "Visitor Trends" })).toBeVisible({ timeout: 90_000 })
  await page.waitForTimeout(800)
  await shot(page, "268-a-admin-collapsed-after-login")
  // Click a parent: its submenu opens; the others stay closed
  const est = nav.getByRole("button", { name: /^Establishments/ })
  await est.click()
  await expect(est).toHaveAttribute("aria-expanded", "true")
  await expect(nav.getByRole("link", { name: /^Applications/ })).toBeVisible()
  await expect(nav.getByRole("link", { name: "Audit Logs" })).toHaveCount(0)
  await shot(page, "268-b-admin-one-group-open")
  // Click again: it closes
  await est.click()
  await expect(est).toHaveAttribute("aria-expanded", "false")
  await expect(nav.getByRole("link", { name: /^Applications/ })).toHaveCount(0)
  // Opening a page from a submenu keeps that submenu open, with the page highlighted
  await nav.getByRole("button", { name: /^Reports/ }).click()
  await nav.getByRole("link", { name: "Tourism Reports" }).click()
  await page.waitForURL(/\/admin\/reports/, { timeout: 60_000 })
  await expect(nav.getByRole("link", { name: "Tourism Reports" })).toHaveAttribute("aria-current", "page")

  // Manager: the same after login
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill("manager.mapulog-pine-ridge-campsite-sample@demo.lakbaynaawan.ph")
  await m.locator('input[type="password"]').first().fill(process.env.E2E_ADMIN_PASSWORD!)
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 60_000 })
  const mnav = m.locator("aside nav")
  const toggle = mnav.getByRole("button", { name: /My Establishments/ })
  await expect(toggle).toHaveAttribute("aria-expanded", "false", { timeout: 60_000 })
  await expect(mnav.getByRole("link", { name: "Tourist Spots", exact: true })).toHaveCount(0)
  await m.waitForTimeout(800)
  await m.screenshot({ path: `${process.env.EVIDENCE_DIR}/268-c-manager-collapsed-after-login.png` })
  await toggle.click()
  await expect(mnav.getByRole("link", { name: "Tourist Spots", exact: true })).toBeVisible()
  await m.screenshot({ path: `${process.env.EVIDENCE_DIR}/268-d-manager-expanded-on-click.png` })
  await toggle.click()
  await expect(mnav.getByRole("link", { name: "Tourist Spots", exact: true })).toHaveCount(0)
  await ctx.close()
})

test("#272 Homepage and Itinerary page share one hero: same background, title with the NAAWAN word design (#277), description and Plan My Itinerary at the same size and place; the Itinerary page has no search, numbers, scroll arrow or feedback button", async ({ page }) => {
  test.setTimeout(240_000)
  await page.emulateMedia({ reducedMotion: "reduce" })
  const measure = async () => {
    const hero = page.getByRole("region", { name: "Plan your Naawan trip" })
    await expect(hero.getByRole("heading", { level: 1 })).toHaveText("Plan your Naawan trip", { timeout: 60_000 })
    const plan = hero.getByRole("button", { name: "Plan My Itinerary" }).or(hero.getByRole("link", { name: "Plan My Itinerary" }))
    await expect(plan).toBeVisible()
    const naawan = hero.getByRole("heading", { level: 1 }).locator('img[src*="naawan-wordmark"]')
    return {
      title: await hero.getByRole("heading", { level: 1 }).boundingBox(),
      text: await hero.getByText(/Pick a ready-made itinerary/).boundingBox(),
      button: await plan.boundingBox(),
      buttonStyle: await plan.evaluate((el) => { const c = getComputedStyle(el); return `${c.backgroundColor} ${c.borderRadius} ${c.fontSize} ${c.fontWeight}` }),
      naawanFont: await naawan.evaluate((el) => `${(el as HTMLImageElement).currentSrc.includes("naawan-wordmark") ? "wordmark" : "?"} ${el.getBoundingClientRect().height.toFixed(0)}`), // the NAAWAN word design (#277)
      background: await hero.locator("img").first().getAttribute("src"),
    }
  }
  const same = (a: { x: number; y: number; width: number; height: number } | null, b: typeof a) => {
    expect(a && b).toBeTruthy()
    // Same size and horizontal place; since #309 the homepage's search and numbers sit inside the hero block, so it starts higher
    for (const k of ["x", "width", "height"] as const) expect(Math.abs(a![k] - b![k]), k).toBeLessThanOrEqual(3)
  }

  for (const [w, h, tag] of [[1440, 820, "desktop"], [390, 844, "phone"]] as const) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto(`${BASE}/`)
    const home = await measure()
    // The homepage keeps its search, numbers, scroll arrow and feedback button
    await expect(page.getByRole("combobox", { name: "Search destination" })).toBeVisible()
    await expect(page.getByLabel("Naawan in numbers")).toBeVisible()
    await expect(page.getByRole("link", { name: "Go to Itinerary" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Naawan Tourism Feedback" })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 2)).toBe(true)
    await page.waitForTimeout(800)
    await shot(page, `272-${tag === "desktop" ? "a" : "c"}-${tag}-homepage`)

    await page.goto(`${BASE}/itinerary`)
    const itin = await measure()
    // Only the hero on the Itinerary page
    await expect(page.getByRole("combobox", { name: "Search destination" })).toHaveCount(0)
    await expect(page.getByLabel("Naawan in numbers")).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Go to Itinerary" })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Naawan Tourism Feedback" })).toHaveCount(0)
    await page.waitForTimeout(800)
    await shot(page, `272-${tag === "desktop" ? "b" : "d"}-${tag}-itinerary`)

    // Same design, same size and place
    expect(itin.background).toBe(home.background)
    expect(itin.naawanFont).toBe(home.naawanFont)
    expect(itin.naawanFont).toMatch(/^wordmark/)
    expect(itin.buttonStyle).toBe(home.buttonStyle)
    same(itin.title, home.title)
    same(itin.text, home.text)
    // Same button size; on the Itinerary page it shares the row with My Saved Itineraries (#321)
    expect(Math.abs(itin.button!.width - home.button!.width)).toBeLessThanOrEqual(3)
    expect(Math.abs(itin.button!.height - home.button!.height)).toBeLessThanOrEqual(3)
  }

  // Plan My Itinerary still opens the planner on the Itinerary page
  await page.setViewportSize({ width: 1440, height: 820 })
  await page.getByRole("button", { name: "Plan My Itinerary" }).click()
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 60_000 })
  await shot(page, "272-e-itinerary-plan-my-itinerary-opens")
})

test("#273 minimal footer: logo, name and tagline with About Us, Contact, Privacy Policy and Terms of Service; copyright and location below; no Explore, Visit or Connect columns; compact on desktop and phone", async ({ page }) => {
  test.setTimeout(180_000)
  for (const [w, h, tag] of [[1440, 820, "desktop"], [390, 844, "phone"]] as const) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto(`${BASE}/about`)
    const footer = page.locator("footer")
    await footer.scrollIntoViewIfNeeded()
    await expect(footer.getByRole("img", { name: "Municipality of Naawan" })).toBeVisible()
    await expect(footer.getByText("Discover, explore, and experience Naawan.")).toBeVisible()
    const links = footer.getByRole("navigation", { name: "Footer" }).getByRole("link")
    await expect(links).toHaveText(["About Us", "Contact", "Privacy Policy", "Terms of Service"])
    await expect(footer.getByRole("heading")).toHaveCount(0) // no Explore / Visit / Connect columns
    for (const gone of ["Tourist Spots", "Interactive Map", "QR Check-in", "Leave Feedback", "Register Your Establishment"]) {
      await expect(footer.getByRole("link", { name: gone })).toHaveCount(0)
    }
    await expect(footer.getByText(/© \d{4} LakbayNaawan/)).toBeVisible()
    await expect(footer.getByText("Naawan, Misamis Oriental, Philippines")).toBeVisible()
    // Dark background, compact
    await expect(footer).toHaveClass(/bg-stone-900/)
    const box = (await footer.boundingBox())!
    expect(box.height).toBeLessThan(tag === "desktop" ? 200 : 300)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
    await page.waitForTimeout(500)
    await shot(page, `273-${tag === "desktop" ? "a" : "b"}-${tag}-footer`)
    await footer.screenshot({ path: `${process.env.EVIDENCE_DIR}/273-${tag === "desktop" ? "c" : "d"}-${tag}-footer-close-up.png` })
  }
  // The links work
  await page.locator("footer").getByRole("link", { name: "Privacy Policy" }).click()
  await page.waitForURL(/\/privacy$/, { timeout: 60_000 })
})

test("#277 hero title uses the decorative NAAWAN word on the Homepage and the Itinerary page: same design, size and place; the title still reads Plan your Naawan trip; one line on phones", async ({ page }) => {
  test.setTimeout(180_000)
  await page.emulateMedia({ reducedMotion: "reduce" })
  for (const [w, h, tag] of [[1440, 820, "desktop"], [390, 844, "phone"]] as const) {
    await page.setViewportSize({ width: w, height: h })
    const seen: { x: number; y: number; width: number; height: number }[] = []
    for (const [path, name] of [["/", "homepage"], ["/itinerary", "itinerary"]] as const) {
      await page.goto(`${BASE}${path}`)
      const title = page.getByRole("region", { name: "Plan your Naawan trip" }).getByRole("heading", { level: 1 })
      // Screen readers and search still get the words
      await expect(title).toHaveText("Plan your Naawan trip", { timeout: 60_000 })
      await expect(page.getByRole("heading", { level: 1, name: "Plan your Naawan trip" })).toBeVisible()
      const word = title.locator('img[src*="naawan-wordmark"]')
      await expect(word).toBeVisible()
      await expect.poll(() => word.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0)).toBe(true)
      // The rest of the hero is unchanged: no cursive font left in the title
      expect(await title.locator("span:not(.sr-only)").count()).toBe(0)
      // One line: the word sits between "Plan your" and "trip"
      const t = (await title.boundingBox())!, img = (await word.boundingBox())!
      expect(t.height).toBeLessThan(img.height * 1.8)
      seen.push(img)
      await page.waitForTimeout(600)
      await page.screenshot({ path: `${process.env.EVIDENCE_DIR}/277-${tag}-${name}-title.png`, clip: { x: Math.max(0, t.x - 24), y: t.y - 60, width: Math.min(w - Math.max(0, t.x - 24), t.width + 48), height: t.height + 120 } })
      await shot(page, `277-${tag}-${name}`)
    }
    // Same size and horizontal place on both pages (the homepage block is taller since #309)
    for (const k of ["x", "width", "height"] as const) expect(Math.abs(seen[0][k] - seen[1][k]), `${tag} ${k}`).toBeLessThanOrEqual(3)
  }
})

test("#356 Manager credentials go to the manager's own registered email: the Add forms say so, approving an application sends them there, and the status says what really happened (Resend too)", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES || !process.env.APP_356 || !process.env.MAIL_LOG, "needs tests/e2e/support/fixture356.ts create and the local SMTP sink")
  test.setTimeout(300_000)
  const { readFileSync } = await import("fs")
  const mails = () => readFileSync(process.env.MAIL_LOG!, "utf8").split("\n=====\n").filter((m) => m.trim())
  await adminLogin(page)
  // Add Tourist Spot, Dining and Accommodation: the credentials go to the email typed for the manager
  for (const [path, name] of [["destinations", "tourist-spot"], ["dining", "dining"], ["accommodations", "accommodation"]] as const) {
    await page.goto(`${BASE}/admin/${path}/new`)
    const tab = page.getByRole("tab", { name: "Manager Account" })
    if (await tab.count()) await tab.click()
    const email = page.locator("#newManagerEmail")
    await email.scrollIntoViewIfNeeded()
    await email.fill("sample.manager@example.com")
    const box = page.locator("#sendManagerCredentials")
    if (!(await box.isChecked())) await box.check()
    const section = page.locator("div").filter({ has: page.locator("#newManagerEmail") }).filter({ hasText: "When this" }).last()
    await expect(section.getByText("The system will generate a temporary password and email the credentials to the manager's email address.")).toBeVisible()
    await expect(section.getByText("Email the credentials to sample.manager@example.com", { exact: true })).toBeVisible()
    await expect(section).not.toContainText("rubiejane")
    if (name === "dining") { await section.scrollIntoViewIfNeeded(); await section.screenshot({ path: `${OUT}/356-a-${name}-form.png` }) }
  }

  // Approve an application: the manager account and the email both use the applicant's email
  const EMAIL = "e2e.356.manager@example.com"
  const before = mails().length
  await page.goto(`${BASE}/admin/applications/${process.env.APP_356}`)
  await page.getByRole("button", { name: "Approve Application" }).click({ timeout: 60_000 })
  await page.getByRole("dialog").getByRole("button", { name: "Approve Application" }).click()
  const done = page.getByText("New manager account created for").locator("..").locator("..")
  await expect(done).toContainText(EMAIL, { timeout: 90_000 })
  await expect(done).toContainText(`Login credentials sent to ${EMAIL} (accepted by the mail server).`)
  await expect(page.getByRole("main")).not.toContainText("rubiejane")
  await expect(page.getByRole("main")).not.toContainText("Delivered successfully")
  const card = page.locator("div").filter({ has: page.getByText("Manager Credentials Email", { exact: true }) }).filter({ has: page.getByRole("button", { name: "Resend" }) }).last()
  await expect(card).toContainText(`Sent to the manager's registered email: ${EMAIL}`)
  await expect(card.getByRole("status", { name: "Credentials email status" })).toContainText("accepted by the mail server")
  await shot(page, "356-b-approved-sent-to-manager", true)
  // The mail server got exactly one message, addressed to the manager, with the login details
  let got = mails().slice(before)
  expect(got.length).toBe(1)
  expect(got[0]).toMatch(new RegExp(`^RCPT <${EMAIL.replace(/\./g, "\\.")}>`))
  expect(got[0]).toMatch(/^To: e2e\.356\.manager@example\.com/m)
  expect(got[0]).toContain("Hi Lyn E2E,")
  expect(got[0]).toContain("Temporary password:")
  expect(got[0]).not.toContain("rubiejane")

  // Resend: a fresh temporary password, to the same manager, with its own result shown
  await card.getByRole("button", { name: "Resend" }).click()
  await expect(card.getByRole("status", { name: "Credentials email status" })).toContainText(`Login credentials sent to ${EMAIL} (accepted by the mail server).`, { timeout: 60_000 })
  got = mails().slice(before)
  expect(got.length).toBe(2)
  expect(got[1]).toMatch(new RegExp(`^RCPT <${EMAIL.replace(/\./g, "\\.")}>`))
  await card.scrollIntoViewIfNeeded()
  await shot(page, "356-c-resend-result")
})

test("#286 Destination Map: no My Location button; the map, markers, category filters and destination list still work and the filter row stays aligned", async ({ page }) => {
  test.setTimeout(180_000)
  for (const vp of [{ width: 1440, height: 900, name: "desktop" }, { width: 390, height: 844, name: "phone" }]) {
    await page.setViewportSize(vp)
    await page.goto(`${BASE}/map`)
    await expect(page.locator(".leaflet-container")).toBeVisible({ timeout: 30_000 })
    await expect(page.getByRole("button", { name: /My Location|Locating/i })).toHaveCount(0)
    await expect(page.getByText(/Your location/i)).toHaveCount(0)
    // Markers and the category filters still work
    const markers = page.locator(".leaflet-marker-icon")
    await expect(markers.first()).toBeVisible()
    const all = page.getByRole("button", { name: /^All\s*\d+/ })
    const total = Number((await all.innerText()).replace(/\D/g, ""))
    expect(total).toBeGreaterThan(0)
    const cat = all.locator("xpath=following-sibling::button").first()
    const catCount = Number((await cat.locator("span").innerText()).replace(/\D/g, ""))
    await cat.click()
    await expect(page.getByText(new RegExp(`^${catCount} destinations?$`))).toBeVisible()
    await all.click()
    await expect(page.getByText(new RegExp(`^${total} destinations?$`))).toBeVisible()
    // The filter row doesn't overflow the page
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    await page.waitForTimeout(1200)
    await shot(page, `286-map-${vp.name}`)
  }
})

test("#288 manager sidebar: Feedback is now Reviews; a manager of several establishment types gets one expandable Reviews menu with Tourist Spot, Accommodation and Dining Reviews; one type gets a single Reviews link", async ({ browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture288.ts create")
  test.setTimeout(240_000)
  const login = async (email: string) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const m = await ctx.newPage()
    await m.goto(`${BASE}/admin/login`)
    await m.locator('input[type="email"]').first().fill(email)
    await m.locator('input[type="password"]').first().fill("E2eReviews288")
    await m.locator('button[type="submit"]').first().click()
    await m.waitForURL(/\/manager/, { timeout: 90_000 })
    return m
  }

  // Several types: one Reviews menu, collapsed until clicked
  const m = await login("e2e.reviews.multi@lakbaynaawan.test")
  const nav = m.locator("aside nav")
  const reviews = nav.getByRole("button", { name: /^Reviews/ })
  await expect(reviews).toHaveAttribute("aria-expanded", "false", { timeout: 60_000 })
  await expect(nav.getByRole("link", { name: "Feedback", exact: true })).toHaveCount(0)
  await expect(nav.getByText("Feedback", { exact: true })).toHaveCount(0)
  await reviews.click()
  await expect(reviews).toHaveAttribute("aria-expanded", "true")
  const pages = [
    { label: "Tourist Spot Reviews", url: /\/manager\/feedback$/ },
    { label: "Accommodation Reviews", url: /\/manager\/accommodations\/feedback$/ },
    { label: "Dining Reviews", url: /\/manager\/dining\/feedback$/ },
  ]
  const labels = await nav.getByRole("link").filter({ hasText: /Reviews$/ }).allInnerTexts()
  expect(labels.map((l) => l.trim())).toEqual(pages.map((p) => p.label))
  await m.waitForTimeout(400)
  await nav.screenshot({ path: `${OUT}/288-a-reviews-menu-expanded.png` })
  for (const [i, p] of pages.entries()) {
    await nav.getByRole("link", { name: p.label, exact: true }).click()
    await expect(m).toHaveURL(p.url, { timeout: 60_000 })
    await expect(m.getByRole("heading", { level: 1, name: p.label })).toBeVisible({ timeout: 60_000 })
    await expect(nav.getByRole("link", { name: p.label, exact: true })).toHaveAttribute("aria-current", "page")
    await expect(nav.getByRole("button", { name: /^Reviews/ })).toHaveAttribute("aria-expanded", "true")
    await m.waitForTimeout(400)
    await m.screenshot({ path: `${OUT}/288-${"bcd"[i]}-${p.label.toLowerCase().replace(/ /g, "-")}.png` })
  }
  await m.context().close()

  // One type: a single Reviews link, no submenu
  const s = await login("e2e.reviews.single@lakbaynaawan.test")
  const snav = s.locator("aside nav")
  await expect(snav.getByRole("link", { name: "Reviews", exact: true })).toBeVisible({ timeout: 60_000 })
  await expect(snav.getByRole("button", { name: /^Reviews/ })).toHaveCount(0)
  await expect(snav.getByText("Feedback", { exact: true })).toHaveCount(0)
  await snav.getByRole("link", { name: "Reviews", exact: true }).click()
  await expect(s).toHaveURL(/\/manager\/dining\/feedback$/, { timeout: 60_000 })
  await expect(s.getByRole("heading", { level: 1, name: "Dining Reviews" })).toBeVisible({ timeout: 60_000 })
  await s.waitForTimeout(400)
  await s.screenshot({ path: `${OUT}/288-e-single-type-reviews-link.png` })
  await s.context().close()
})

test("#287 manager QR Codes page: every establishment's Visitor Check-In and Review QR codes, to view, download and print", async ({ browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture287.ts create (demo database)")
  test.setTimeout(240_000)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill("e2e.qr.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eQrCodes287")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 90_000 })

  // The sidebar has QR Codes
  const nav = m.locator("aside nav")
  await nav.getByRole("link", { name: "QR Codes", exact: true }).click()
  await expect(m).toHaveURL(/\/manager\/qr-codes$/, { timeout: 60_000 })
  await expect(m.getByRole("heading", { level: 1, name: "QR Codes" })).toBeVisible({ timeout: 60_000 })
  await expect(nav.getByRole("link", { name: "QR Codes", exact: true })).toHaveAttribute("aria-current", "page")

  const spot = m.getByRole("region", { name: "Mat-i Farm Trail & Orchard (Sample)" })
  const stay = m.getByRole("region", { name: /Baybay Homestay/ })
  const dining = m.getByRole("region", { name: /Linangkayan Lutong Bahay/ })
  for (const r of [spot, stay, dining]) await expect(r).toBeVisible()

  // Tourist spot and stand-alone accommodation: one Check-In & Review QR (#325)
  for (const r of [spot, stay]) {
    await expect(r.getByRole("img", { name: /Check-In & Review QR QR code for/ })).toBeVisible({ timeout: 60_000 })
    await expect(r.getByRole("region", { name: "Feedback QR Code" })).toHaveCount(0)
    await expect(r.getByRole("button", { name: "Print" }).first()).toBeEnabled()
    // Downloads give PNG files
    const [dl] = await Promise.all([m.waitForEvent("download"), r.getByRole("link", { name: "Download", exact: true }).first().click()])
    expect(dl.suggestedFilename()).toMatch(/\.png$/i)
  }
  // Dining: Review QR (dining has no Visitor Check-In)
  await expect(dining.getByRole("img", { name: /^Review QR code for/ })).toBeVisible()
  await expect(dining.getByText(/Visitor Check-In/)).toHaveCount(0) // #358: no check-in section or notice for dining

  // Print opens the printable page
  const [popup] = await Promise.all([m.waitForEvent("popup"), spot.getByRole("button", { name: "Print" }).first().click()])
  await expect(popup.locator("h1")).toContainText("Mat-i Farm Trail & Orchard")
  await popup.close()

  await imagesLoaded(m)
  await m.evaluate(() => window.scrollTo(0, 0))
  await m.waitForTimeout(400)
  await m.screenshot({ path: `${OUT}/287-a-qr-codes-page.png` })
  await spot.screenshot({ path: `${OUT}/287-b-tourist-spot-qr-codes.png` })
  await stay.scrollIntoViewIfNeeded()
  await stay.screenshot({ path: `${OUT}/287-c-accommodation-qr-codes.png` })
  await dining.scrollIntoViewIfNeeded()
  await dining.screenshot({ path: `${OUT}/287-d-dining-review-qr.png` })
  await ctx.close()
})

test("#283 RBAC: a Manager can't open Admin pages (direct URLs included) and an Admin can't open Manager pages; each role's My Account and Settings open its own page with the signed-in user's information", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture287.ts create (demo database)")
  test.setTimeout(300_000)
  const ADMIN_PAGES = ["/admin", "/admin/settings", "/admin/settings/account", "/admin/settings/categories", "/admin/users", "/admin/destinations", "/admin/applications", "/admin/reports"]
  const MANAGER_PAGES = ["/manager", "/manager/settings", "/manager/qr-codes", "/manager/spot", "/manager/visitors", "/manager/reports"]

  // Signed out: both panels go to the staff sign-in
  for (const p of ["/admin/settings", "/manager/settings"]) {
    await page.goto(`${BASE}${p}`)
    // each portal's own sign-in page (#326: /manager/login)
    await expect(page).toHaveURL(p.startsWith("/admin") ? /\/admin\/login/ : /\/manager\/login/, { timeout: 60_000 })
  }

  // Manager
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill("e2e.qr.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eQrCodes287")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 90_000 })
  for (const p of ADMIN_PAGES) {
    await m.goto(`${BASE}${p}`)
    await expect(m, `${p} must not open for a Manager`).toHaveURL(`${BASE}/manager`, { timeout: 60_000 })
    await expect(m.getByText("Manager Panel", { exact: false }).first()).toBeVisible()
  }
  const mnav = m.locator("aside nav")
  for (const adminOnly of ["Users", "Applications", "Categories", "Audit Logs"]) await expect(mnav.getByRole("link", { name: adminOnly, exact: true })).toHaveCount(0)
  await m.getByRole("button", { name: "User menu" }).click()
  const mmenu = m.getByRole("menu")
  await expect(mmenu.getByRole("menuitem", { name: "My Profile" })).toHaveAttribute("href", "/manager/profile") // #299
  await expect(mmenu.getByRole("menuitem", { name: /Settings/ })).toHaveCount(0)
  await m.waitForTimeout(300)
  await m.screenshot({ path: `${OUT}/283-a-manager-user-menu.png` })
  await mmenu.getByRole("menuitem", { name: "My Profile" }).click()
  await expect(m).toHaveURL(/\/manager\/profile$/, { timeout: 60_000 })
  await expect(m.getByTestId("account-email")).toHaveText("e2e.qr.manager@lakbaynaawan.test")
  await expect(m.getByTestId("account-name")).toHaveText("E2E QR Manager")
  await expect(m.getByTestId("account-role")).toHaveText("Manager")
  await m.screenshot({ path: `${OUT}/283-b-manager-settings-own-account.png` })
  await ctx.close()

  // Admin
  await adminLogin(page)
  for (const p of MANAGER_PAGES) {
    await page.goto(`${BASE}${p}`)
    await expect(page, `${p} must not open for an Admin`).toHaveURL(`${BASE}/admin`, { timeout: 60_000 })
  }
  await page.getByRole("button", { name: "User menu" }).click()
  const amenu = page.getByRole("menu")
  await expect(amenu.getByRole("menuitem", { name: "My Profile" })).toHaveAttribute("href", "/admin/profile") // #299
  await expect(amenu.getByRole("menuitem", { name: /Settings/ })).toHaveCount(0)
  await page.waitForTimeout(300)
  await page.screenshot({ path: `${OUT}/283-c-admin-user-menu.png` })
  await amenu.getByRole("menuitem", { name: "My Profile" }).click()
  await expect(page).toHaveURL(/\/admin\/profile$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { level: 1, name: "My Profile" })).toBeVisible()
  await expect(page.getByTestId("account-email")).toHaveText(process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph")
  await expect(page.getByTestId("account-role")).toHaveText("Admin")
  await expect(page.getByRole("link", { name: /\/manager\// })).toHaveCount(0)
  expect(await page.locator('a[href^="/manager"]').count()).toBe(0)
  await page.screenshot({ path: `${OUT}/283-d-admin-my-account.png` })
  await page.goto(`${BASE}/admin/settings`)
  await page.screenshot({ path: `${OUT}/283-e-admin-settings-hub.png` })
})

test("#280 Admin & Manager Security Settings: one card each for Change Password, Change Login Email and Notifications; Show/Hide on every password field; requirements and messages shown; current email read-only, new email and password empty; password change still works", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture287.ts create (demo database)")
  test.setTimeout(300_000)
  const EMAIL = "e2e.qr.manager@lakbaynaawan.test", PASS = "E2eQrCodes287", NEW = "E2eSecure280x"

  async function checkPage(p: Page, email: string, tag: string) {
    await expect(p.getByRole("heading", { level: 1, name: "Account Settings" })).toBeVisible({ timeout: 60_000 })
    await expect(p.getByText("Manage your account security and login credentials.")).toBeVisible()
    for (const card of ["Change Password", "Change Login Email"]) await expect(p.getByRole("region", { name: card, exact: true })).toBeVisible()
    const pw = p.getByRole("region", { name: "Change Password", exact: true })
    const em = p.getByRole("region", { name: "Change Login Email", exact: true })
    // Show/Hide on every password field
    for (const [box, id] of [[pw, "currentPassword"], [pw, "newPassword"], [pw, "confirmPassword"], [em, "emailCurrentPassword"]] as const) {
      const input = box.locator(`#${id}`)
      await expect(input).toHaveAttribute("type", "password")
      await input.fill("Secret123")
      await box.locator(`button[aria-controls="${id}"]`).click()
      await expect(input).toHaveAttribute("type", "text")
      await expect(box.locator(`button[aria-controls="${id}"]`)).toHaveAccessibleName("Hide password")
      await box.locator(`button[aria-controls="${id}"]`).click()
      await expect(input).toHaveAttribute("type", "password")
      await input.fill("")
    }
    // Current email read-only; new email and its password empty
    await expect(em.locator("#currentEmail")).toHaveValue(email)
    await expect(em.locator("#currentEmail")).toHaveAttribute("readonly", "")
    await expect(em.locator("#newEmail")).toHaveValue("")
    await expect(em.locator("#emailCurrentPassword")).toHaveValue("")
    await expect(em.getByText("A verification code will be sent to your new email.")).toBeVisible()
    // Requirements are listed and checked while typing; messages on submit
    const rules = pw.getByRole("list", { name: "Password requirements" })
    await pw.locator("#newPassword").fill("abc")
    await expect(rules.getByRole("listitem").filter({ hasText: "A letter" })).toHaveAttribute("data-met", "true")
    await expect(rules.getByRole("listitem").filter({ hasText: "At least 8 characters" })).toHaveAttribute("data-met", "false")
    await expect(rules.getByRole("listitem").filter({ hasText: "A number" })).toHaveAttribute("data-met", "false")
    await pw.locator("#currentPassword").fill("whatever1")
    await pw.locator("#confirmPassword").fill("abd")
    await pw.getByRole("button", { name: "Update Password" }).click()
    await expect(pw.getByText("New password must be at least 8 characters.")).toBeVisible()
    await expect(pw.getByText("New passwords don't match.")).toBeVisible()
    await p.waitForTimeout(300)
    await p.screenshot({ path: `${OUT}/280-${tag}-validation.png`, fullPage: true })
    await pw.locator("#currentPassword").fill("")
    await pw.locator("#newPassword").fill("")
    await pw.locator("#confirmPassword").fill("")
  }

  // Manager: the design, then a real password change and back
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill(EMAIL)
  await m.locator('input[type="password"]').first().fill(PASS)
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 90_000 })
  await m.goto(`${BASE}/manager/settings`)
  await expect(m.getByRole("heading", { level: 1, name: "Account Settings" })).toBeVisible({ timeout: 60_000 })
  await m.screenshot({ path: `${OUT}/280-a-manager-security-settings.png`, fullPage: true })
  await checkPage(m, EMAIL, "b-manager")
  const pw = m.getByRole("region", { name: "Change Password", exact: true })
  for (const [from, to] of [[PASS, NEW], [NEW, PASS]]) {
    await pw.locator("#currentPassword").fill(from)
    await pw.locator("#newPassword").fill(to)
    await pw.locator("#confirmPassword").fill(to)
    for (const item of await pw.getByRole("list", { name: "Password requirements" }).getByRole("listitem").all()) await expect(item).toHaveAttribute("data-met", "true")
    await pw.getByRole("button", { name: "Update Password" }).click()
    await expect(pw.getByRole("status")).toContainText("Password updated", { timeout: 60_000 })
    if (to === NEW) await m.screenshot({ path: `${OUT}/280-c-manager-password-updated.png` })
  }
  // Phone
  await m.setViewportSize({ width: 390, height: 844 })
  await m.reload()
  await expect(m.getByRole("heading", { level: 1, name: "Account Settings" })).toBeVisible({ timeout: 60_000 })
  expect(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await m.screenshot({ path: `${OUT}/280-d-manager-phone.png`, fullPage: true })
  await ctx.close()

  // Admin: the same design on My Account
  await adminLogin(page)
  await page.goto(`${BASE}/admin/settings/account`)
  await page.screenshot({ path: `${OUT}/280-e-admin-security-settings.png`, fullPage: true })
  await checkPage(page, process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph", "f-admin")
})

test("#284 Admin Tourist Spots: no Status filter (Category and Search stay), no Featured column or Featured options in the forms; leaving an unsaved Add/Edit form asks Continue Editing or Discard Changes", async ({ page }) => {
  test.setTimeout(240_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/destinations`)
  const main = page.getByRole("main")
  const table = main.getByRole("table")
  await expect(table).toBeVisible({ timeout: 60_000 })
  // Filters: Search and Category only
  await expect(main.getByPlaceholder("Search spots…")).toBeVisible()
  const combos = main.getByRole("combobox")
  await expect(combos).toHaveCount(1)
  await expect(combos.first()).toContainText("All Categories")
  await combos.first().click()
  await expect(page.getByRole("option", { name: "All Statuses" })).toHaveCount(0)
  const cat = page.getByRole("option").nth(1)
  const catName = (await cat.innerText()).trim()
  await cat.click()
  await expect(page).toHaveURL(/categoryId=/)
  await expect(table.getByRole("row").nth(1)).toBeVisible({ timeout: 60_000 })
  for (const c of await table.getByRole("row").filter({ has: page.getByRole("cell") }).locator("td:nth-child(2)").allInnerTexts()) expect(c.trim()).toBe(catName)
  // Table: Status stays, Featured is gone
  await expect(table.getByRole("columnheader", { name: "Status" })).toHaveCount(1)
  await expect(table.getByRole("columnheader", { name: "Featured" })).toHaveCount(0)
  await expect(table.getByText("Published").first()).toBeVisible()
  await shot(page, "284-a-tourist-spots-filters-and-table")

  // Forms: no Featured option (tourist spot, dining, accommodation)
  for (const p of ["/admin/destinations/new", "/admin/dining/new", "/admin/accommodations/new"]) {
    await page.goto(`${BASE}${p}`)
    await expect(page.getByRole("main").locator("form, [role=tabpanel]").first()).toBeVisible({ timeout: 60_000 })
    for (const tab of await page.getByRole("tab").all()) { await tab.click(); await expect(page.locator("#featured")).toHaveCount(0) }
    await expect(page.locator("#featured")).toHaveCount(0)
    await expect(page.getByText(/Feature this/)).toHaveCount(0)
  }

  // Unsaved changes on Add Tourist Spot: a sidebar link asks first
  await page.goto(`${BASE}/admin/destinations/new`)
  const name = page.locator("#name")
  await name.fill("Unsaved Test Spot")
  await page.locator("aside nav").getByRole("link", { name: "Dashboard" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "Unsaved Changes" })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Continue Editing" })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Discard Changes" })).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "284-b-unsaved-changes-dialog")
  await dialog.getByRole("button", { name: "Continue Editing" }).click()
  await expect(page).toHaveURL(/\/admin\/destinations\/new$/)
  await expect(name).toHaveValue("Unsaved Test Spot")
  // The Back button asks too; Discard Changes leaves
  await page.getByRole("main").getByRole("link", { name: /^Back to/ }).first().click()
  await expect(dialog.getByRole("heading", { name: "Unsaved Changes" })).toBeVisible()
  await dialog.getByRole("button", { name: "Discard Changes" }).click()
  await expect(page).toHaveURL(/\/admin\/destinations$/, { timeout: 60_000 })
  // An untouched form leaves without asking
  await page.goto(`${BASE}/admin/destinations/new`)
  await expect(name).toBeVisible({ timeout: 60_000 })
  await page.locator("aside nav").getByRole("link", { name: "Dashboard" }).click()
  await expect(page).toHaveURL(`${BASE}/admin`, { timeout: 60_000 })

  // Edit Tourist Spot: Cancel with a change asks; nothing is saved
  await page.goto(`${BASE}/admin/destinations`)
  await page.getByRole("main").getByRole("table").getByRole("row").nth(1).getByRole("button").last().click()
  await page.getByRole("menuitem", { name: /Edit/ }).click()
  await expect(page).toHaveURL(/\/admin\/destinations\/[^/]+\/edit$/, { timeout: 60_000 })
  const original = await name.inputValue()
  await name.fill(`${original} (changed)`)
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await expect(dialog.getByRole("heading", { name: "Unsaved Changes" })).toBeVisible()
  await dialog.getByRole("button", { name: "Continue Editing" }).click()
  await expect(name).toHaveValue(`${original} (changed)`)
  await shot(page, "284-c-edit-form-continue-editing")
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await dialog.getByRole("button", { name: "Discard Changes" }).click()
  await expect(page).toHaveURL(/\/admin\/destinations$/, { timeout: 60_000 })
  await expect(page.getByRole("main").getByText(`${original} (changed)`)).toHaveCount(0)
})

test("#281 Dining & Accommodation filters: Breakfast/Lunch/Dinner only in Meal Type; cuisine and dietary tags once each; the Stay row has only accommodation types; every filter shows only matching places", async ({ page }) => {
  test.setTimeout(240_000)
  const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim()

  // Dining
  await page.goto(`${BASE}/dining`)
  const chips = page.getByRole("navigation", { name: "Cuisine and dietary filters" })
  await expect(chips).toBeVisible({ timeout: 60_000 })
  const names = (await chips.getByRole("link").allInnerTexts()).map((t) => t.trim())
  expect(names[0]).toBe("All")
  for (const meal of ["Breakfast", "Lunch", "Dinner"]) expect(names).not.toContain(meal)
  expect(new Set(names.map(norm)).size).toBe(names.length)
  // Meal Type keeps exactly Breakfast, Lunch and Dinner
  const meal = page.getByLabel("Meal type")
  expect((await meal.locator("option").allInnerTexts()).map((t) => t.trim())).toEqual(["Meal Type", "Breakfast", "Lunch", "Dinner"])
  for (const f of ["Search dining", "Price range", "Barangay", "Sort by"]) await expect(page.getByLabel(f).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "List view" })).toBeVisible()
  await shot(page, "281-a-dining-filters")
  // A tag shows only places with that tag
  const tag = chips.getByRole("link").nth(1)
  const tagName = (await tag.innerText()).trim()
  await tag.click()
  await expect(page).toHaveURL(/tagId=/)
  await expect(chips.getByRole("link", { name: tagName, exact: true })).toHaveAttribute("aria-current", "page")
  const cards = page.getByRole("article")
  const n = await cards.count()
  for (let i = 0; i < n; i++) await expect(cards.nth(i).getByText(tagName, { exact: true }).first()).toBeAttached()
  // Meal Type with the tag keeps both
  await meal.selectOption("LUNCH")
  await expect(page).toHaveURL(/meal=LUNCH/)
  await expect(page).toHaveURL(/tagId=/)
  await shot(page, "281-b-dining-tag-and-meal")

  // Accommodation
  await page.goto(`${BASE}/accommodations`)
  const types = page.getByRole("navigation", { name: "Accommodation types" })
  await expect(types).toBeVisible({ timeout: 60_000 })
  const typeNames = (await types.getByRole("link").allInnerTexts()).map((t) => t.trim())
  expect(typeNames[0]).toBe("All types")
  expect(new Set(typeNames.map(norm)).size).toBe(typeNames.length)
  const ALLOWED = ["Resort", "Beach Resort", "Hotel", "Inn", "Lodge", "Guesthouse", "Pension House", "Homestay", "Transient House"] // ACCOMMODATION_TYPES
  for (const t of typeNames.slice(1)) expect(ALLOWED.map(norm), `${t} is an accommodation type`).toContain(norm(t))
  for (const gone of ["Budget Friendly", "Parking", "WiFi", "Restroom", "Lifeguard", "Food Stalls"]) await expect(types.getByRole("link", { name: gone, exact: true })).toHaveCount(0)
  await expect(page.getByLabel("Price").first()).toBeVisible()
  await expect(page.getByLabel("Sort by").first()).toBeVisible()
  for (const v of ["Grid view", "List view", "Map view"]) await expect(page.getByRole("link", { name: v })).toBeVisible()
  await shot(page, "281-c-stay-filters")
  // A type shows only that type
  const t1 = types.getByRole("link").nth(1)
  const t1Name = (await t1.innerText()).trim()
  await t1.click()
  await expect(page).toHaveURL(/type=/)
  const stays = page.getByRole("article")
  const m = await stays.count()
  expect(m).toBeGreaterThan(0)
  for (let i = 0; i < m; i++) await expect(stays.nth(i).getByText(t1Name, { exact: true }).first()).toBeAttached()
  await shot(page, "281-d-stay-one-type")
})

test("#282 Admin & Manager notifications: no Notifications in the sidebar; the bell opens a dropdown with All / Unread, New, Today and Earlier, unread in light green, Mark all as read, and View Previous Notifications to the full history", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture282.ts create (demo database)")
  test.setTimeout(300_000)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill("e2e.notif282@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eNotif282")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 90_000 })

  // No Notifications in the sidebar; the bell stays with the unread count
  await expect(m.locator("aside nav").getByRole("link", { name: /Notifications/ })).toHaveCount(0)
  const bell = m.locator("header").getByRole("button", { name: "2 unread notifications" })
  await expect(bell.getByTestId("unread-badge")).toHaveText("2", { timeout: 60_000 })

  // Dropdown: All, grouped New / Today / Earlier, recent ones only
  await bell.click()
  const dd = m.getByRole("dialog", { name: "Notifications" })
  await expect(dd.getByRole("heading", { name: "Notifications" })).toBeVisible()
  await expect(dd.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(dd.getByRole("button", { name: "Unread (2)" })).toBeVisible()
  await expect(dd.getByRole("region", { name: "New" }).locator("[data-notification]")).toHaveCount(2, { timeout: 60_000 })
  await expect(dd.getByRole("region", { name: "Today" }).locator("[data-notification]")).toHaveCount(2)
  await expect(dd.getByRole("region", { name: "Earlier" }).locator("[data-notification]")).toHaveCount(4) // only the 8 most recent
  for (const n of await dd.locator("[data-notification='unread']").all()) await expect(n).toHaveClass(/bg-emerald-50/)
  await expect(dd.locator("[data-notification='read']").first()).not.toHaveClass(/bg-emerald-50/)
  await expect(dd.getByText("2m ago")).toBeVisible()
  await expect(dd.getByRole("link", { name: "See all" })).toHaveAttribute("href", "/manager/notifications")
  await m.waitForTimeout(400)
  await m.screenshot({ path: `${OUT}/282-a-dropdown-all.png` })

  // Unread filter
  await dd.getByRole("button", { name: "Unread (2)" }).click()
  await expect(dd.locator("[data-notification]")).toHaveCount(2, { timeout: 60_000 })
  await expect(dd.locator("[data-notification='read']")).toHaveCount(0)
  await m.screenshot({ path: `${OUT}/282-b-dropdown-unread.png` })

  // Clicking a notification opens its page and marks it read; the bell count follows
  await dd.locator("[data-notification]").filter({ hasText: "Visitor Check-in Recorded" }).getByRole("link").click()
  await expect(m).toHaveURL(/\/manager\/visitors/, { timeout: 60_000 })
  await expect(m.locator("header").getByRole("button", { name: "1 unread notifications" })).toBeVisible({ timeout: 60_000 })

  // View Previous Notifications → the full history
  await m.locator("header").getByRole("button", { name: "1 unread notifications" }).click()
  await m.getByRole("link", { name: "View Previous Notifications" }).click()
  await expect(m).toHaveURL(/\/manager\/notifications$/, { timeout: 60_000 })
  await expect(m.getByRole("heading", { level: 1, name: "All Notifications" })).toBeVisible()
  await expect(m.getByRole("link", { name: "All (14)" })).toHaveAttribute("aria-current", "page")
  await expect(m.getByRole("link", { name: "Unread (1)" })).toBeVisible()
  await expect(m.locator("[data-notification]")).toHaveCount(10)
  await expect(m.getByText("Showing 1–10 of 14 notifications")).toBeVisible()
  for (const g of ["New", "Today", "Earlier"]) await expect(m.getByRole("region", { name: g })).toBeVisible()
  await m.screenshot({ path: `${OUT}/282-c-all-notifications-page.png`, fullPage: true })
  await m.getByRole("navigation", { name: "Pages" }).getByRole("link", { name: "2", exact: true }).click()
  await expect(m).toHaveURL(/page=2/)
  await expect(m.locator("[data-notification]")).toHaveCount(4)
  // Mark as Read and Mark All as Read keep the bell in step
  await m.getByRole("link", { name: "Unread (1)" }).click()
  await expect(m.locator("[data-notification]")).toHaveCount(1, { timeout: 60_000 })
  await m.getByRole("button", { name: /^Mark ".*" as read$/ }).click()
  await expect(m.locator("[data-notification]")).toHaveCount(0, { timeout: 60_000 })
  await expect(m.locator("header").getByRole("button", { name: "Notifications", exact: true })).toBeVisible({ timeout: 60_000 })
  await expect(m.getByText("You're all caught up.")).toBeVisible()
  await ctx.close()

  // Admin: the same bell and dropdown; no Notifications in the sidebar
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const nav = page.locator("aside nav")
  const collapsed = nav.getByRole("button", { expanded: false })
  for (let i = 0; i < 10 && (await collapsed.count()) > 0; i++) { await collapsed.first().click(); await page.waitForTimeout(150) }
  await expect(nav.getByRole("link", { name: /Notifications/ })).toHaveCount(0)
  await page.locator("header").getByRole("button", { name: /Notifications|unread notifications/ }).click()
  const add = page.getByRole("dialog", { name: "Notifications" })
  await expect(add.getByRole("button", { name: /^Unread \(\d+\)$/ })).toBeVisible()
  await expect(add.getByRole("link", { name: "View Previous Notifications" })).toHaveAttribute("href", "/admin/notifications")
  await page.waitForTimeout(500)
  await page.screenshot({ path: `${OUT}/282-d-admin-dropdown.png` })
  await add.getByRole("link", { name: "View Previous Notifications" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "All Notifications" })).toBeVisible({ timeout: 60_000 })
})

test("#285 Archive hides an establishment and keeps its manager; Restore publishes it again; permanent delete removes a manager with no other establishment (signed out, can't sign in) and keeps one who has others", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture285.ts create (demo database)")
  test.setTimeout(600_000)
  const PASS = "E2eArchive285"
  const signIn = async (email: string) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const p = await ctx.newPage()
    await p.goto(`${BASE}/admin/login`)
    await p.locator('input[type="email"]').first().fill(email)
    await p.locator('input[type="password"]').first().fill(PASS)
    await p.locator('button[type="submit"]').first().click()
    return p
  }
  const rowMenu = async (path: string, name: string) => {
    await page.goto(`${BASE}${path}`)
    const row = page.getByRole("row").filter({ hasText: name })
    await expect(row).toBeVisible({ timeout: 60_000 })
    await row.getByRole("button", { name: "Actions" }).click()
    return row
  }
  await adminLogin(page)

  // 1. Archive: hidden from the public website; information and the manager stay
  const spotName = "Archive Test Cove (E2E 285)"
  await rowMenu("/admin/destinations?search=Archive%20Test%20Cove", spotName)
  await page.getByRole("menuitem", { name: "Archive" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Archive" }).click()
  await expect(page.getByRole("row").filter({ hasText: spotName })).toContainText("Archived", { timeout: 60_000 })
  await shot(page, "285-a-archived-in-admin")
  const pub = await browser.newPage()
  // The details page is Not Found (the status can stay 200 while the page streams)
  await pub.goto(`${BASE}/destinations/archive-test-cove-e2e-285`)
  await expect(pub.getByRole("heading", { name: /Not Found/i }).first()).toBeVisible({ timeout: 60_000 })
  await expect(pub.getByRole("heading", { level: 1, name: /Archive Test Cove/ })).toHaveCount(0)
  await pub.screenshot({ path: `${OUT}/285-a2-archived-public-not-found.png` })
  await pub.goto(`${BASE}/destinations?search=Archive%20Test%20Cove`)
  await expect(pub.getByText(spotName)).toHaveCount(0)
  const spotMgr = await signIn("e2e.285.spot@lakbaynaawan.test")
  await spotMgr.waitForURL(/\/manager/, { timeout: 90_000 })
  await spotMgr.context().close()

  // 2. Restore: Published and visible to tourists right away
  await rowMenu("/admin/destinations?search=Archive%20Test%20Cove", spotName)
  await page.getByRole("menuitem", { name: "Restore" }).click()
  await expect(page.getByRole("dialog")).toContainText("published again")
  await page.getByRole("dialog").getByRole("button", { name: "Restore" }).click()
  await expect(page.getByRole("row").filter({ hasText: spotName })).toContainText("Published", { timeout: 60_000 })
  await shot(page, "285-b-restored-published")
  await pub.goto(`${BASE}/destinations/archive-test-cove-e2e-285`)
  await expect(pub.getByRole("heading", { level: 1 })).toContainText("Archive Test Cove")
  await pub.screenshot({ path: `${OUT}/285-c-restored-public-page.png` })
  await pub.close()

  // 3. Delete the only establishment of a signed-in manager: the account is gone and the session ends
  const single = await signIn("e2e.285.single@lakbaynaawan.test")
  await single.waitForURL(/\/manager/, { timeout: 90_000 })
  await rowMenu("/admin/accommodations?search=Lone%20Stay", "Lone Stay Inn (E2E 285)")
  await page.getByRole("menuitem", { name: "Delete" }).click()
  await expect(page.getByRole("dialog")).toContainText("manager account is also deleted")
  await page.waitForTimeout(300)
  await shot(page, "285-d-delete-dialog")
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 60_000 })
  await expect(page.locator("tr", { hasText: "Lone Stay Inn (E2E 285)" })).toHaveCount(0, { timeout: 60_000 })
  await single.goto(`${BASE}/manager/settings`)
  await expect(single).toHaveURL(/\/admin\/login\?removed=1/, { timeout: 60_000 })
  await expect(single.getByText("Your account is no longer active.").first()).toBeVisible()
  await single.goto(`${BASE}/manager`)
  await expect(single).toHaveURL(/\/admin\/login/, { timeout: 60_000 })
  await single.screenshot({ path: `${OUT}/285-e-deleted-manager-signed-out.png` })
  await single.context().close()
  const again = await signIn("e2e.285.single@lakbaynaawan.test")
  await expect(again.getByRole("alert")).toBeVisible({ timeout: 60_000 })
  await expect(again).toHaveURL(/\/admin\/login/)
  await again.screenshot({ path: `${OUT}/285-f-deleted-manager-cannot-sign-in.png` })
  await again.context().close()
  await page.goto(`${BASE}/admin/users?search=e2e.285.single`)
  await expect(page.getByText("e2e.285.single@lakbaynaawan.test")).toHaveCount(0, { timeout: 60_000 })

  // 4. A manager with another establishment keeps the account
  await rowMenu("/admin/accommodations?search=Harbor%20Delete", "Harbor Delete Inn (E2E 285)")
  await page.getByRole("menuitem", { name: "Delete" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 60_000 })
  await expect(page.locator("tr", { hasText: "Harbor Delete Inn (E2E 285)" })).toHaveCount(0, { timeout: 60_000 })
  const multi = await signIn("e2e.285.multi@lakbaynaawan.test")
  await multi.waitForURL(/\/manager/, { timeout: 90_000 })
  await expect(multi.getByText("Harbor Keep Inn (E2E 285)").first()).toBeVisible({ timeout: 60_000 })
  await expect(multi.getByText("Harbor Delete Inn (E2E 285)")).toHaveCount(0)
  await multi.screenshot({ path: `${OUT}/285-g-manager-keeps-other-establishment.png` })
  await multi.context().close()
})

test("#300 Manager QR Codes: one Review QR per place (no duplicate under the accommodation), designed like the Visitor Check-In QR with Download, Print, Copy Link and Preview", async ({ browser }) => {
  test.skip(true, "superseded by #325: one Check-In & Review QR per tourist spot/accommodation; reviews follow a check-in")
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture300.ts create (demo database)")
  test.setTimeout(300_000)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true, permissions: ["clipboard-read", "clipboard-write"] })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill("e2e.300.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eReviewQr300")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 90_000 })
  await m.goto(`${BASE}/manager/qr-codes`)
  await expect(m.getByRole("heading", { level: 1, name: "QR Codes" })).toBeVisible({ timeout: 60_000 })

  // One Review QR for the place; the accommodation at the spot points to it
  await expect(m.getByRole("region", { name: "Review QR Code" })).toHaveCount(1, { timeout: 60_000 })
  const spot = m.getByRole("region", { name: "Twin Cove (E2E 300)" })
  const stay = m.getByRole("region", { name: "Twin Cove Cottages (E2E 300)" })
  await expect(stay.getByRole("region", { name: "Review QR Code" })).toHaveCount(0)
  await expect(stay.getByText(/Uses the same Review QR Code as/)).toContainText("Twin Cove (E2E 300)")
  const review = spot.getByRole("region", { name: "Review QR Code" })
  await expect(review.getByRole("list", { name: "Available services" })).toContainText("Tourist Spot")
  await expect(review.getByRole("list", { name: "Available services" })).toContainText("Accommodation")

  // Same design as the Visitor Check-In QR: large centred QR and the same four actions
  const checkIn = spot.locator("div.rounded-2xl.shadow-sm").filter({ hasText: "Visitor Check-In QR" }).first()
  const qrBox = await review.getByRole("img", { name: /^Review QR code for/ }).boundingBox()
  const ciBox = await checkIn.getByRole("img").first().boundingBox()
  expect(Math.round(qrBox!.width)).toBe(Math.round(ciBox!.width))
  for (const a of ["Download", "Copy Link", "Preview"]) await expect(review.getByRole(a === "Copy Link" ? "button" : "link", { name: a, exact: true })).toBeVisible()
  await expect(review.getByRole("button", { name: "Print", exact: true })).toBeVisible()
  const [dl] = await Promise.all([m.waitForEvent("download"), review.getByRole("link", { name: "Download", exact: true }).click()])
  expect(dl.suggestedFilename()).toMatch(/\.png$/i)
  await review.getByRole("button", { name: "Copy Link" }).click()
  await expect(review.getByRole("button", { name: "Copied!" })).toBeVisible()
  expect(await m.evaluate(() => navigator.clipboard.readText())).toMatch(/\/review\/twin-cove-e2e-300$/)
  await expect(review.getByRole("link", { name: "Preview" })).toHaveAttribute("href", /\/review\/twin-cove-e2e-300$/)
  const [print] = await Promise.all([m.waitForEvent("popup"), review.getByRole("button", { name: "Print", exact: true }).click()])
  await expect(print.getByText("SCAN ME")).toBeVisible()
  await print.close()

  // The unified Review QR still lets visitors pick a service
  const pub = await ctx.newPage()
  await pub.goto(`${BASE}/review/twin-cove-e2e-300`)
  await expect(pub.getByText(/Twin Cove/).first()).toBeVisible({ timeout: 60_000 })
  await pub.screenshot({ path: `${OUT}/300-c-review-page-from-qr.png` })
  await pub.close()

  await imagesLoaded(m)
  await m.evaluate(() => window.scrollTo(0, 0))
  await spot.screenshot({ path: `${OUT}/300-a-spot-check-in-and-review-qr.png` })
  await stay.scrollIntoViewIfNeeded()
  await stay.screenshot({ path: `${OUT}/300-b-accommodation-no-duplicate.png` })
  await ctx.close()
})

test("#299 System Configuration (Admin only, sliders icon, Categories/Amenities/Dining Tags with Back to System Configuration), My Profile (read-only, with a Manager's establishments) and Account Settings (Change Password and Change Login Email only); profile menu has only My Profile and Sign Out", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture287.ts create (demo database)")
  test.setTimeout(360_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const nav = page.locator("aside nav")
  await nav.getByRole("button", { name: /^System/ }).click()
  await expect(nav.getByRole("link", { name: "System Configuration" })).toHaveAttribute("href", "/admin/settings")
  await expect(nav.getByRole("link", { name: "System Configuration" }).locator("svg.lucide-sliders-horizontal")).toHaveCount(1)
  await expect(nav.getByRole("link", { name: "Account Settings" })).toHaveAttribute("href", "/admin/settings/account")
  await expect(nav.getByRole("link", { name: "Categories", exact: true })).toHaveCount(0)
  await expect(nav.getByRole("link", { name: "Settings", exact: true })).toHaveCount(0)

  // System Configuration
  await nav.getByRole("link", { name: "System Configuration" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "System Configuration" })).toBeVisible({ timeout: 60_000 })
  const main = page.getByRole("main")
  const cards = main.locator('a[href^="/admin/settings/"]')
  expect((await cards.allInnerTexts()).map((t) => t.split("\n")[0].trim())).toEqual(["Tourist Spot Categories", "Amenities", "Dining Tags"])
  await expect(main.getByText(/My Account|Account Settings/)).toHaveCount(0)
  await shot(page, "299-a-system-configuration")
  for (const [label, path] of [["Tourist Spot Categories", "categories"], ["Amenities", "amenities"], ["Dining Tags", "dining-tags"]]) {
    await page.goto(`${BASE}/admin/settings`)
    await main.getByRole("link", { name: new RegExp(label) }).click()
    await expect(page).toHaveURL(new RegExp(`/admin/settings/${path}$`), { timeout: 60_000 })
    const back = main.getByRole("link", { name: "Back to System Configuration" })
    await expect(back).toBeVisible({ timeout: 60_000 })
    const sys = nav.getByRole("button", { name: /^System/ })
    if ((await sys.getAttribute("aria-expanded")) === "false") await sys.click()
    await expect(nav.getByRole("link", { name: "System Configuration" })).toHaveAttribute("aria-current", "page")
    if (path === "categories") await shot(page, "299-b-categories-back-to-system-configuration")
    await back.click()
    await expect(page).toHaveURL(/\/admin\/settings$/, { timeout: 60_000 })
  }

  // Account Settings: two sections, no Back to Settings
  if ((await nav.getByRole("button", { name: /^System/ }).getAttribute("aria-expanded")) === "false") await nav.getByRole("button", { name: /^System/ }).click()
  await nav.getByRole("link", { name: "Account Settings" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Account Settings" })).toBeVisible({ timeout: 60_000 })
  for (const r of ["Change Password", "Change Login Email"]) await expect(main.getByRole("region", { name: r, exact: true })).toBeVisible()
  for (const r of ["Account Information", "Notifications"]) await expect(main.getByRole("region", { name: r, exact: true })).toHaveCount(0)
  await expect(main.getByRole("link", { name: /^Back to/ })).toHaveCount(0)
  await expect(nav.getByRole("link", { name: "Account Settings" })).toHaveAttribute("aria-current", "page")
  await shot(page, "299-c-admin-account-settings", true)

  // Profile menu: only My Profile and Sign Out → My Profile
  await page.getByRole("button", { name: "User menu" }).click()
  const menu = page.getByRole("menu")
  expect((await menu.getByRole("menuitem").allInnerTexts()).map((t) => t.trim())).toEqual(["My Profile", "Sign Out"])
  await page.waitForTimeout(300)
  await shot(page, "299-d-profile-menu")
  await menu.getByRole("menuitem", { name: "My Profile" }).click()
  await expect(page).toHaveURL(/\/admin\/profile$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { level: 1, name: "My Profile" })).toBeVisible()
  await expect(page.getByTestId("account-email")).toHaveText(process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph")
  await expect(page.getByTestId("account-role")).toHaveText("Admin")
  await expect(page.getByTestId("account-status")).toHaveText("Active")
  await expect(main.getByRole("region", { name: "Assigned Establishments" })).toHaveCount(0)
  await expect(main.locator("input, textarea, select")).toHaveCount(0) // read-only
  await shot(page, "299-e-admin-my-profile")

  // Manager
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill("e2e.qr.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eQrCodes287")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 90_000 })
  const mnav = m.locator("aside nav")
  await expect(mnav.getByRole("link", { name: "Account Settings" })).toHaveAttribute("href", "/manager/settings")
  await expect(mnav.getByRole("link", { name: "System Configuration" })).toHaveCount(0)
  await m.goto(`${BASE}/admin/settings`)
  await expect(m).toHaveURL(`${BASE}/manager`, { timeout: 60_000 })
  await m.getByRole("button", { name: "User menu" }).click()
  expect((await m.getByRole("menu").getByRole("menuitem").allInnerTexts()).map((t) => t.trim())).toEqual(["My Profile", "Sign Out"])
  await m.getByRole("menu").getByRole("menuitem", { name: "My Profile" }).click()
  await expect(m).toHaveURL(/\/manager\/profile$/, { timeout: 60_000 })
  await expect(m.getByTestId("account-name")).toHaveText("E2E QR Manager")
  await expect(m.getByTestId("account-email")).toHaveText("e2e.qr.manager@lakbaynaawan.test")
  await expect(m.getByTestId("account-role")).toHaveText("Manager")
  await expect(m.getByTestId("account-status")).toHaveText("Active")
  const assigned = m.getByRole("region", { name: "Assigned Establishments" })
  for (const n of ["Mat-i Farm Trail & Orchard (Sample)", "Baybay Homestay (Sample)", "Linangkayan Lutong Bahay (Sample)"]) await expect(assigned.getByText(n)).toBeVisible()
  await m.screenshot({ path: `${OUT}/299-f-manager-my-profile.png`, fullPage: true })
  await mnav.getByRole("link", { name: "Account Settings" }).click()
  await expect(m.getByRole("heading", { level: 1, name: "Account Settings" })).toBeVisible({ timeout: 60_000 })
  for (const r of ["Account Information", "Notifications"]) await expect(m.getByRole("main").getByRole("region", { name: r, exact: true })).toHaveCount(0)
  await m.screenshot({ path: `${OUT}/299-g-manager-account-settings.png`, fullPage: true })
  await ctx.close()
})

test("#301 Back navigation: every inner, detail and manage page of the Admin and Manager panels has the same Back to … button at the top left, pointing to the right page; top-level pages have none", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES || !process.env.IDS_FILE, "needs tests/e2e/support/fixture287.ts create and tests/e2e/support/ids301.ts (demo database)")
  test.setTimeout(600_000)
  const { readFileSync } = await import("fs")
  const ids = JSON.parse(readFileSync(process.env.IDS_FILE!, "utf8")) as Record<string, string>
  let style: string | null = null
  async function expectBack(p: Page, path: string, label: string | null, to?: string) {
    await p.goto(`${BASE}${path}`)
    await expect(p.locator("main h1, main h2").first()).toBeVisible({ timeout: 90_000 })
    const back = p.getByRole("main").getByRole("link", { name: /^Back to / })
    if (label === null) { await expect(back, `${path} is a top-level page`).toHaveCount(0); return }
    await expect(back, `${path} has Back to ${label}`).toHaveCount(1)
    await expect(back).toHaveText(`Back to ${label}`)
    if (to) await expect(back).toHaveAttribute("href", to)
    // Same look and place everywhere: first thing in the page, at the top left
    const cls = await back.getAttribute("class")
    style ??= cls
    expect(cls).toBe(style)
    const box = (await back.boundingBox())!
    const main = (await p.getByRole("main").boundingBox())!
    expect(box.x - main.x).toBeLessThan(60)
    expect(box.y - main.y).toBeLessThan(60)
  }

  await adminLogin(page)
  const ADMIN: [string, string | null, string?][] = [
    ["/admin/destinations/new", "Tourist Spots", "/admin/destinations"],
    [`/admin/destinations/${ids.spot}/edit`, "Tourist Spots", "/admin/destinations"],
    ["/admin/dining/new", "Dining Establishments", "/admin/dining"],
    [`/admin/dining/${ids.dining}/edit`, "Dining Establishments", "/admin/dining"],
    ["/admin/accommodations/new", "Accommodations", "/admin/accommodations"],
    [`/admin/accommodations/${ids.stay}/edit`, "Accommodations", "/admin/accommodations"],
    ["/admin/transport-routes/new", "Transport Fare Routes", "/admin/transport-routes"],
    [`/admin/transport-routes/${ids.route}/edit`, "Transport Fare Routes", "/admin/transport-routes"],
    ["/admin/travel-guides/new", "Travel Guide", "/admin/travel-guides"],
    [`/admin/travel-guides/${ids.guide}/edit`, "Travel Guide", "/admin/travel-guides"],
    [`/admin/applications/${ids.app}`, "Applications", "/admin/applications"],
    ["/admin/settings/categories", "System Configuration", "/admin/settings"],
    ["/admin/settings/amenities", "System Configuration", "/admin/settings"],
    ["/admin/settings/dining-tags", "System Configuration", "/admin/settings"],
    ["/admin/notifications", "Dashboard", "/admin"],
    ["/admin", null], ["/admin/destinations", null], ["/admin/settings", null], ["/admin/settings/account", null], ["/admin/profile", null],
  ]
  for (const [path, label, to] of ADMIN.filter(([p]) => !p.includes("undefined"))) {
    await expectBack(page, path, label, to)
    if (path === "/admin/destinations/new") await shot(page, "301-a-admin-add-tourist-spot")
    if (path.startsWith("/admin/applications/")) await shot(page, "301-b-admin-application-detail")
    if (path === "/admin/settings/categories") await shot(page, "301-c-admin-categories")
    if (path === "/admin/notifications") await shot(page, "301-d-admin-all-notifications")
  }
  // The button goes back to the right page
  await page.goto(`${BASE}/admin/travel-guides/new`)
  await page.getByRole("main").getByRole("link", { name: "Back to Travel Guide" }).click()
  await expect(page).toHaveURL(/\/admin\/travel-guides$/, { timeout: 60_000 })

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill("e2e.qr.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eQrCodes287")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 90_000 })
  const MANAGER: [string, string | null, string?][] = [
    ["/manager/establishments/new", "My Establishments", "/manager/establishments"],
    ["/manager/spot", "My Establishments", "/manager/establishments"],
    ["/manager/dining", "My Establishments", "/manager/establishments"],
    ["/manager/accommodations", "My Establishments", "/manager/establishments"],
    ["/manager/notifications", "Dashboard", "/manager"],
    ["/manager", null], ["/manager/establishments", null], ["/manager/qr-codes", null], ["/manager/settings", null], ["/manager/profile", null],
  ]
  for (const [path, label, to] of MANAGER) {
    await expectBack(m, path, label, to)
    if (path === "/manager/spot") await m.screenshot({ path: `${OUT}/301-e-manager-manage-spot.png` })
    if (path === "/manager/establishments/new") await m.screenshot({ path: `${OUT}/301-f-manager-new-establishment.png` })
  }
  await ctx.close()
})

test("#302 Manager assignment: an accommodation at a tourist spot linked to a different manager is flagged, Use <spot manager> fixes it, and each manager then sees only their own establishments", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture302.ts create (demo database)")
  test.setTimeout(420_000)
  const signIn = async (email: string) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const p = await ctx.newPage()
    await p.goto(`${BASE}/admin/login`)
    await p.locator('input[type="email"]').first().fill(email)
    await p.locator('input[type="password"]').first().fill("E2eAssign302")
    await p.locator('button[type="submit"]').first().click()
    await p.waitForURL(/\/manager/, { timeout: 90_000 })
    return p
  }
  const establishments = async (p: Page) => {
    await p.goto(`${BASE}/manager/profile`)
    return (await p.getByRole("region", { name: "Assigned Establishments" }).getByRole("link").allInnerTexts()).map((t) => t.trim())
  }
  // Before: the accommodation shows in the other manager's portal
  const b = await signIn("e2e.302.other@lakbaynaawan.test")
  expect(await establishments(b)).toContain("Concepcion Cove Rooms (E2E 302)")

  await adminLogin(page)
  await page.goto(`${BASE}/admin/accommodations?search=Concepcion%20Cove`)
  const row = page.getByRole("row").filter({ hasText: "Concepcion Cove Rooms (E2E 302)" })
  await row.getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: /Edit/ }).click()
  await expect(page).toHaveURL(/\/admin\/accommodations\/[^/]+\/edit/, { timeout: 60_000 })
  const warning = page.getByRole("alert").filter({ hasText: "which is managed by" })
  await expect(warning).toContainText("Concepcion Cove (E2E 302)", { timeout: 60_000 })
  await expect(warning).toContainText("Arnel Test 302")
  await warning.scrollIntoViewIfNeeded()
  await shot(page, "302-a-mismatched-manager-warning")
  await warning.getByRole("button", { name: "Use Arnel Test 302" }).click()
  await expect(warning).toHaveCount(0)
  await expect(page.getByRole("combobox", { name: "Assign existing manager" })).toContainText("Arnel Test 302")
  await page.getByRole("button", { name: /Save Changes|Save/ }).last().click()
  await expect(page.getByText("Changes saved.")).toBeVisible({ timeout: 90_000 })
  await shot(page, "302-b-saved-correct-manager")

  // After: each manager sees only their own establishments
  expect(await establishments(b)).toEqual(["Green Village (E2E 302)"])
  await b.screenshot({ path: `${OUT}/302-c-other-manager-only-own.png` })
  await b.goto(`${BASE}/manager/accommodations`)
  await expect(b.getByText("Concepcion Cove Rooms (E2E 302)")).toHaveCount(0)
  await b.context().close()
  const a = await signIn("e2e.302.spot@lakbaynaawan.test")
  const mine = await establishments(a)
  expect(mine).toContain("Concepcion Cove (E2E 302)")
  expect(mine).toContain("Concepcion Cove Rooms (E2E 302)")
  expect(mine).not.toContain("Green Village (E2E 302)")
  await a.screenshot({ path: `${OUT}/302-d-spot-manager-has-both.png` })
  await a.context().close()
})

test("#336 #337 #338 System Configuration: name-only Add/Edit forms (Add Category, no Slug or Icon), Activate/Deactivate in the table with confirmation, saving works and duplicate names are refused; amenity changes show in the forms", async ({ page }) => {
  test.setTimeout(480_000)
  await adminLogin(page)
  const KINDS = [
    { path: "categories", singular: "Category", name: "Hilltop Test (E2E 338)" },
    { path: "amenities", singular: "Amenity", name: "Hammock Area (E2E 338)" },
    { path: "dining-tags", singular: "Dining Tag", name: "Kinilaw Specialty (E2E 338)" },
  ]
  for (const k of KINDS) {
    await page.goto(`${BASE}/admin/settings/${k.path}`)
    const main = page.getByRole("main")
    await main.getByRole("button", { name: `Add ${k.singular}` }).click()
    const dialog = page.getByRole("dialog")
    // #336: title, only Name and Active
    await expect(dialog.getByRole("heading", { name: `Add ${k.singular}` })).toBeVisible()
    await expect(dialog.getByText(/Categorie\b|Amenitie\b/)).toHaveCount(0)
    // #385: a searchable list of common names, with Others (Please Specify) for a custom one
    const others = async () => { await dialog.getByRole("combobox", { name: k.singular }).click(); await dialog.getByRole("option", { name: "Others (Please Specify)" }).click() }
    await others()
    await expect(dialog.getByLabel("Please specify")).toBeVisible()
    await expect(dialog.getByLabel("Active")).toBeChecked()
    await expect(dialog.getByText(/Slug|Icon/)).toHaveCount(0)
    await dialog.getByLabel("Please specify").fill(k.name)
    if (k.path === "categories") await shot(page, "338-a-add-category-form")
    await dialog.getByRole("button", { name: "Save" }).click()
    // #338: saves without an error
    await expect(dialog).toHaveCount(0, { timeout: 60_000 })
    const row = main.getByRole("row").filter({ hasText: k.name })
    await expect(row).toContainText("Active", { timeout: 60_000 })
    // #338: the same name again (different case and spacing) is refused with a clear message
    await main.getByRole("button", { name: `Add ${k.singular}` }).click()
    await others()
    await dialog.getByLabel("Please specify").fill(`  ${k.name.toLowerCase()} `)
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(dialog.getByRole("alert")).toContainText("already exists", { timeout: 60_000 })
    if (k.path === "categories") await shot(page, "338-b-duplicate-refused")
    await dialog.getByRole("button", { name: "Cancel" }).click()
    await expect(main.getByRole("row").filter({ hasText: k.name })).toHaveCount(1)
    // #336/#337: Edit has only the name (no Active checkbox); renaming saves
    await row.getByRole("button", { name: `Edit ${k.name}` }).click()
    await expect(dialog.getByRole("heading", { name: `Edit ${k.singular}` })).toBeVisible()
    await expect(dialog.getByLabel("Active")).toHaveCount(0)
    await expect(dialog.locator("input")).toHaveCount(1)
    const renamed = k.name.replace(" (E2E 338)", " Renamed (E2E 338)")
    await dialog.getByLabel(`${k.singular} Name`).fill(renamed)
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(dialog).toHaveCount(0, { timeout: 60_000 })
    const row2 = main.getByRole("row").filter({ hasText: renamed })
    await expect(row2).toBeVisible({ timeout: 60_000 })
    // #337: Deactivate / Activate from the table, with a confirmation
    await row2.getByRole("button", { name: `Deactivate ${renamed}` }).click()
    await expect(dialog).toContainText("Nothing is deleted")
    if (k.path === "categories") { await page.waitForTimeout(300); await shot(page, "337-a-deactivate-confirmation") }
    await dialog.getByRole("button", { name: "Deactivate" }).click()
    await expect(row2).toContainText("Inactive", { timeout: 60_000 })
    if (k.path === "amenities") {
      // #338: a deactivated amenity is not offered for new selections
      await page.goto(`${BASE}/admin/accommodations/new`)
      await expect(page.getByRole("main")).toBeVisible({ timeout: 60_000 })
      await expect(page.getByText(renamed)).toHaveCount(0)
      await page.goto(`${BASE}/admin/settings/${k.path}`)
    }
    if (k.path === "categories") await shot(page, "337-b-deactivated")
    await main.getByRole("row").filter({ hasText: renamed }).getByRole("button", { name: `Activate ${renamed}` }).click()
    await dialog.getByRole("button", { name: "Activate" }).click()
    await expect(main.getByRole("row").filter({ hasText: renamed })).toContainText("Active", { timeout: 60_000 })
    if (k.path === "amenities") {
      // …and an active one is offered right away (registration and admin forms)
      await page.goto(`${BASE}/admin/accommodations/new`)
      await expect(page.getByText(renamed).first()).toBeAttached({ timeout: 60_000 })
      await page.goto(`${BASE}/register`)
      await expect(page.getByRole("main")).toBeVisible({ timeout: 60_000 })
      await page.goto(`${BASE}/admin/settings/${k.path}`)
      await shot(page, "338-c-amenities-saved-and-active")
    }
    if (k.path === "categories") await shot(page, "337-c-table-actions")
  }
})

test("#309 #310 #311 homepage: search centred under Plan My Itinerary (~72% of the numbers' width, 25–30px above them), feedback at the upper right; search finds tourist spots, dining and accommodations under their categories, with an All / Tourist Spots / Dining / Accommodation filter", async ({ page }) => {
  test.skip(true, "superseded by #382: the search above Plan My Itinerary, Naawan Tourism Feedback beside it, a styled category list (covered by the #382 test)")
  test.setTimeout(240_000)
  await page.goto(`${BASE}/`)
  const hero = page.getByRole("region", { name: "Plan your Naawan trip" })
  const plan = hero.getByRole("link", { name: /Plan My Itinerary/ })
  const search = hero.getByRole("search", { name: "Search Naawan" })
  const stats = hero.getByRole("list", { name: "Naawan in numbers" }).or(hero.locator('dl[aria-label="Naawan in numbers"]'))
  const feedback = page.getByRole("button", { name: "Naawan Tourism Feedback" })
  await expect(search).toBeVisible({ timeout: 60_000 })
  // #309 layout
  const [b, s, n, f, nav] = await Promise.all([plan.boundingBox(), search.boundingBox(), stats.boundingBox(), feedback.boundingBox(), page.getByRole("banner").boundingBox()])
  expect(s!.y).toBeGreaterThan(b!.y + b!.height) // below the button
  expect(Math.abs((s!.x + s!.width / 2) - (n!.x + n!.width / 2))).toBeLessThan(3) // centred
  expect(s!.width / n!.width).toBeGreaterThan(0.68)
  expect(s!.width / n!.width).toBeLessThan(0.76)
  const gap = n!.y - (s!.y + s!.height)
  expect(gap).toBeGreaterThanOrEqual(25)
  expect(gap).toBeLessThanOrEqual(30)
  expect(f!.y).toBeGreaterThanOrEqual(nav!.y + nav!.height) // below the navigation…
  expect(f!.y).toBeLessThan(nav!.y + nav!.height + 40) // …at the top
  expect(f!.x + f!.width).toBeGreaterThan(1440 - 140) // right side
  expect(f!.height).toBeGreaterThanOrEqual(44) // slightly larger
  await shot(page, "309-a-homepage-layout")

  // #310: dining and accommodations are found too, under their categories, and open their pages
  const box = page.getByLabel("Search destination")
  const results = page.getByRole("listbox", { name: "Search results" })
  await box.fill("Sample")
  for (const g of ["Tourist Spots", "Dining", "Accommodation"]) await expect(results.getByRole("group", { name: g })).toBeVisible()
  await page.waitForTimeout(300)
  await shot(page, "310-a-results-by-category")
  await box.fill("Linangkayan")
  await expect(results.getByRole("group", { name: "Dining" }).getByRole("option").first()).toContainText("Linangkayan")
  await results.getByRole("group", { name: "Dining" }).getByRole("button").first().click()
  await expect(page).toHaveURL(/\/dining\/[^/]+$/, { timeout: 60_000 })
  await page.goto(`${BASE}/`)
  await page.getByLabel("Search destination").fill("Baybay")
  await expect(results.getByRole("group", { name: "Accommodation" })).toContainText("Baybay")
  await results.getByRole("group", { name: "Accommodation" }).getByRole("button").first().click()
  await expect(page).toHaveURL(/\/accommodations\/[^/]+$/, { timeout: 60_000 })

  // #311: the filter (All by default) narrows the results to one category
  await page.goto(`${BASE}/`)
  const filter = page.getByLabel("Search in")
  await expect(filter).toHaveValue("all")
  expect((await filter.locator("option").allInnerTexts()).map((t) => t.trim())).toEqual(["All", "Tourist Spots", "Dining", "Accommodation"])
  const fb = (await filter.boundingBox())!, sb = (await page.getByLabel("Search destination").boundingBox())!
  expect(fb.x).toBeGreaterThan(sb.x + sb.width - 5) // on the right of the search field
  await page.getByLabel("Search destination").fill("Sample")
  await filter.selectOption("dining")
  await expect(results.getByRole("group")).toHaveCount(1)
  await expect(results.getByRole("group", { name: "Dining" })).toBeVisible()
  await page.waitForTimeout(300)
  await shot(page, "311-a-filter-dining")
  await filter.selectOption("stay")
  await expect(results.getByRole("group")).toHaveCount(1)
  await expect(results.getByRole("group", { name: "Accommodation" })).toBeVisible()
  await filter.selectOption("spot")
  await expect(results.getByRole("group", { name: "Tourist Spots" })).toBeVisible()
  await expect(results.getByRole("group")).toHaveCount(1)

  // Phone: everything fits
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/`)
  await expect(page.getByLabel("Search destination")).toBeVisible({ timeout: 60_000 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  await shot(page, "309-b-homepage-phone")
})

test("#312 Tourist Spots: sorting, grid/list view and filters keep the active search (also a search typed without pressing Enter)", async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto(`${BASE}/destinations`)
  const box = page.getByLabel("Search destinations")
  await expect(box).toBeVisible({ timeout: 60_000 })
  const total = await page.getByRole("article").count()
  // Type only (no Enter): the search applies by itself
  await box.fill("Sample")
  await expect(page).toHaveURL(/search=Sample/, { timeout: 30_000 })
  const names = async () => (await page.getByRole("article").locator("h3, h2").allInnerTexts()).map((t) => t.trim())
  await expect.poll(async () => (await names()).length).toBeLessThan(total)
  for (const n of await names()) expect(n).toMatch(/Sample/i)
  // Sort keeps the search
  await page.getByLabel("Sort by").first().selectOption("rating")
  await expect(page).toHaveURL(/search=Sample/)
  await expect(page).toHaveURL(/sort=rating/)
  await expect(box).toHaveValue("Sample")
  for (const n of await names()) expect(n).toMatch(/Sample/i)
  const ratings = await page.getByRole("article").evaluateAll((as) => as.map((a) => Number((a.textContent?.match(/(\d\.\d)/) ?? [])[1] ?? 0)))
  expect(ratings).toEqual([...ratings].sort((a, b) => b - a))
  await shot(page, "312-a-search-and-sort")
  // List view keeps both
  await page.getByRole("link", { name: "List view" }).click()
  await expect(page).toHaveURL(/view=list/, { timeout: 30_000 })
  await expect(page).toHaveURL(/search=Sample/)
  await expect(page).toHaveURL(/sort=rating/)
  await expect(box).toHaveValue("Sample")
  for (const n of await names()) expect(n).toMatch(/Sample/i)
  await shot(page, "312-b-list-view-keeps-search")
  // A new search typed without Enter, then a different sort and the rating filter: all kept
  await box.fill("Cove")
  await page.getByLabel("Sort by").first().selectOption("newest")
  await expect(page).toHaveURL(/search=Cove/, { timeout: 30_000 })
  await expect(page).toHaveURL(/sort=newest/)
  await page.getByLabel("Minimum rating").selectOption("3")
  await expect(page).toHaveURL(/minRating=3/)
  await expect(page).toHaveURL(/search=Cove/)
  await expect(page).toHaveURL(/view=list/)
  await expect(box).toHaveValue("Cove")
  await shot(page, "312-c-filters-keep-search")
})

test("#335 report date range: an end date before the start date can't be chosen or applied, shows Please select a valid date range., and no statistics are shown for it", async ({ page }) => {
  test.setTimeout(240_000)
  await adminLogin(page)
  // Peak Visitor Analytics (Tourism Reports)
  await page.goto(`${BASE}/admin/reports`)
  const peak = page.getByRole("region", { name: "Peak Visitor Analytics" })
  await expect(peak).toBeVisible({ timeout: 60_000 })
  await peak.getByRole("button", { name: "Custom Date Range" }).click()
  const from = peak.getByLabel("From", { exact: true }), to = peak.getByLabel("To", { exact: true })
  await from.fill("2026-11-20")
  await expect(to).toHaveAttribute("min", "2026-11-20") // earlier end dates are disabled
  await to.fill("2026-11-10")
  await expect(peak.getByRole("alert")).toContainText("Please select a valid date range.")
  await expect(peak.getByRole("button", { name: "Apply" })).toBeDisabled()
  await peak.scrollIntoViewIfNeeded()
  await shot(page, "335-a-invalid-range-blocked")
  // An invalid range in the address is refused too — no zero statistics
  await page.goto(`${BASE}/admin/reports?peak=custom&peakFrom=2026-11-20&peakTo=2026-11-10`)
  await expect(peak.getByRole("alert").filter({ hasText: "Please select a valid date range" }).first()).toBeVisible({ timeout: 60_000 })
  await expect(peak.getByText("No Visitor Data Available")).toHaveCount(0)
  await expect(peak.getByRole("group", { name: "Busiest Weekday" })).toHaveCount(0)
  // A valid range works (zero statistics only when the valid range has no records)
  await page.goto(`${BASE}/admin/reports?peak=custom&peakFrom=2026-01-01&peakTo=2026-11-20`)
  await expect(peak.getByRole("alert")).toHaveCount(0)
  await expect(peak.getByRole("group", { name: "Busiest Weekday" }).or(peak.getByText("No Visitor Data Available"))).toBeVisible({ timeout: 60_000 })
  await shot(page, "335-b-valid-range")

  // Report generator: Custom Date Range
  const settings = page.locator("form").filter({ hasText: "Report Type" })
  await settings.getByRole("combobox").first().click()
  await page.getByRole("option", { name: "Custom Date Range" }).click()
  await settings.getByRole("button", { name: "Start date" }).click()
  await page.getByRole("button", { name: /November 20th/ }).click()
  await expect(settings.getByRole("button", { name: /Nov 20, 2026/ })).toBeVisible()
  await settings.getByRole("button", { name: "End date" }).click()
  const cal = page.locator("[data-radix-popper-content-wrapper]").last()
  await expect(cal.getByRole("button", { name: /November 10th/ })).toBeDisabled() // earlier than the start
  await expect(cal.getByRole("button", { name: /November 25th/ })).toBeEnabled()
  await page.keyboard.press("Escape")
  await shot(page, "335-c-generator-end-date-limited")
})

test("#328 notification history: Previous, Next and page numbers at the bottom; read/unread and links kept on every page", async ({ browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture282.ts create (demo database)")
  test.setTimeout(240_000)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/admin/login`)
  await m.locator('input[type="email"]').first().fill("e2e.notif282@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eNotif282")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager/, { timeout: 90_000 })
  await m.goto(`${BASE}/manager/notifications`)
  const pages = m.getByRole("navigation", { name: "Pages" })
  await expect(pages).toBeVisible({ timeout: 60_000 })
  // Page 1 of 2: 10 notifications, Previous unavailable, Next and page numbers
  await expect(m.locator("[data-notification]")).toHaveCount(10)
  await expect(m.getByText("Showing 1–10 of 14 notifications")).toBeVisible()
  await expect(pages.getByRole("link", { name: "Previous page" })).toHaveAttribute("aria-disabled", "true")
  await expect(pages.getByRole("link", { name: "Previous page" })).toContainText("Previous")
  await expect(pages.getByRole("link", { name: "Next page" })).toContainText("Next")
  await expect(pages.getByRole("link", { name: "1", exact: true })).toHaveAttribute("aria-current", "page")
  await expect(m.locator("[data-notification='unread']")).toHaveCount(2)
  await pages.scrollIntoViewIfNeeded()
  await m.screenshot({ path: `${OUT}/328-a-page-1.png`, fullPage: true })
  // Next → page 2
  await pages.getByRole("link", { name: "Next page" }).click()
  await expect(m).toHaveURL(/page=2/, { timeout: 60_000 })
  await expect(m.locator("[data-notification]")).toHaveCount(4)
  await expect(m.getByText("Showing 11–14 of 14 notifications")).toBeVisible()
  await expect(pages.getByRole("link", { name: "Next page" })).toHaveAttribute("aria-disabled", "true")
  await expect(pages.getByRole("link", { name: "2", exact: true })).toHaveAttribute("aria-current", "page")
  await m.screenshot({ path: `${OUT}/328-b-page-2.png`, fullPage: true })
  // Previous and page numbers go back; a notification still opens its page
  await pages.getByRole("link", { name: "Previous page" }).click()
  await expect(m).not.toHaveURL(/page=2/, { timeout: 60_000 })
  await pages.getByRole("link", { name: "2", exact: true }).click()
  await expect(m).toHaveURL(/page=2/, { timeout: 60_000 })
  await m.locator("[data-notification]").first().getByRole("link").click()
  await expect(m).toHaveURL(/\/manager\/dining\/feedback/, { timeout: 60_000 })
  await ctx.close()
})

test("#330 #331 events: Same-Day Event sets the end date to the start date with its own end time; start and end are compared as they're picked (no earlier end date, end time after start time); the same-day schedule saves and shows on the public page", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture330.ts create (demo database)")
  test.setTimeout(300_000)
  const TITLE = "Sunset Lantern Walk (E2E 330)"
  await adminLogin(page)
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: `Edit ${TITLE}` }).click()
  const dlg = page.getByRole("dialog", { name: "Edit Event" })
  const sched = dlg.getByRole("region", { name: "Event Schedule" })
  await expect(sched).toBeVisible({ timeout: 60_000 })
  const day = new Date(Date.now() + 7 * 86_400_000 + 8 * 3_600_000).toISOString().slice(0, 10)
  // #331: the end date can't be earlier than the start date
  await sched.getByLabel("Event start date").fill(day)
  await expect(sched.getByLabel("Event end date")).toHaveAttribute("min", day)
  // #330: Same-Day Event — the end date follows the start date; only the end time is chosen
  await sched.getByLabel(/Same-Day Event/).check()
  await expect(sched.getByLabel("Event end date")).toBeDisabled()
  await sched.getByLabel("Event start time").fill("16:00")
  await sched.getByLabel("Event end time").fill("15:00")
  await expect(sched.getByRole("alert")).toHaveText("The end time must be later than the start time.")
  await sched.scrollIntoViewIfNeeded()
  await shot(page, "330-a-same-day-end-before-start")
  await expect(dlg.getByRole("button", { name: "Save Event" })).toBeDisabled() // can't be saved (#364)
  await sched.getByLabel("Event end time").fill("21:00")
  await expect(sched.getByRole("alert")).toHaveCount(0)
  await shot(page, "330-b-same-day-valid")
  await dlg.getByRole("button", { name: "Save Event" }).click()
  await expect(dlg).toHaveCount(0, { timeout: 60_000 })
  // Saved and shown on the public Events page as one day, 4:00 PM – 9:00 PM
  const row = page.getByRole("row").filter({ hasText: TITLE })
  await expect(row).toBeVisible()
  await expect(row).not.toContainText("–")
  const href = await page.getByRole("link", { name: TITLE }).first().getAttribute("href").catch(() => null)
  await page.goto(`${BASE}/events`)
  await page.getByRole("link", { name: new RegExp(TITLE.replace(/[()]/g, "\\$&")) }).first().click()
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible({ timeout: 60_000 })
  const details = page.getByRole("list", { name: "Event details" }).or(page.locator('dl[aria-label="Event details"]'))
  await expect(details).toContainText(/4:00\s?PM – 9:00\s?PM/)
  await shot(page, "330-c-public-event-same-day")
  void href
  // Multi-day again: unchecking lets the end date differ
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: `Edit ${TITLE}` }).click()
  await expect(sched.getByLabel(/Same-Day Event/)).toBeChecked()
  await sched.getByLabel(/Same-Day Event/).uncheck()
  await expect(sched.getByLabel("Event end date")).toBeEnabled()
  await expect(sched.getByLabel("Event end date")).toHaveAttribute("min", day)
})

test("#326 Manager credentials: the email's link opens the Manager Portal sign-in; a new manager signs in with the temporary password, must set a new password before using the portal, and can't open the Admin Portal", async ({ browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture326.ts create (demo database)")
  test.setTimeout(300_000)
  const EMAIL = "e2e.326.manager@lakbaynaawan.test"
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  // Signed out, the Manager Portal sends you to its own sign-in page
  await m.goto(`${BASE}/manager`)
  await expect(m).toHaveURL(/\/manager\/login/, { timeout: 60_000 })
  await expect(m.getByText("Establishment Manager Portal")).toBeVisible()
  await m.screenshot({ path: `${OUT}/326-a-manager-portal-sign-in.png` })
  await m.locator('input[type="email"]').first().fill(EMAIL)
  await m.locator('input[type="password"]').first().fill("Temp-326-abcd")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(/\/manager(?!\/login)/, { timeout: 90_000 })
  // First sign-in: set a new password before anything else
  await expect(m.getByRole("heading", { name: "Set your new password" })).toBeVisible({ timeout: 60_000 })
  await expect(m.locator("aside nav")).toHaveCount(0)
  await m.screenshot({ path: `${OUT}/326-b-first-login-set-password.png` })
  for (const p of ["/manager/spot", "/manager/settings", "/manager/qr-codes"]) {
    await m.goto(`${BASE}${p}`)
    await expect(m.getByRole("heading", { name: "Set your new password" })).toBeVisible({ timeout: 60_000 })
  }
  await m.getByLabel("Temporary password").fill("Temp-326-abcd")
  await m.getByLabel("New password", { exact: true }).fill("MyOwnPass326")
  await m.getByLabel("Confirm new password").fill("MyOwnPass326")
  await m.getByRole("button", { name: "Set Password and Continue" }).click()
  // Then the Manager Portal opens with the assigned establishment
  await expect(m.locator("aside nav")).toBeVisible({ timeout: 90_000 })
  await expect(m.getByRole("heading", { name: "Set your new password" })).toHaveCount(0)
  await m.goto(`${BASE}/manager/profile`)
  await expect(m.getByRole("region", { name: "Assigned Establishments" })).toContainText("First Login Cove (E2E 326)", { timeout: 60_000 })
  await m.screenshot({ path: `${OUT}/326-c-manager-portal-after-new-password.png` })
  // Admin Portal stays closed to managers
  await m.goto(`${BASE}/admin`)
  await expect(m).toHaveURL(`${BASE}/manager`, { timeout: 60_000 })
  await ctx.close()
  // The temporary password no longer works; the new one signs straight in (no second prompt)
  const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const n = await c2.newPage()
  await n.goto(`${BASE}/manager/login`)
  await n.locator('input[type="email"]').first().fill(EMAIL)
  await n.locator('input[type="password"]').first().fill("Temp-326-abcd")
  await n.locator('button[type="submit"]').first().click()
  await expect(n.getByText(/Invalid email or password/)).toBeVisible({ timeout: 60_000 })
  await n.locator('input[type="password"]').first().fill("MyOwnPass326")
  await n.locator('button[type="submit"]').first().click()
  await n.waitForURL(/\/manager(?!\/login)/, { timeout: 90_000 })
  await expect(n.locator("aside nav")).toBeVisible({ timeout: 60_000 })
  await expect(n.getByRole("heading", { name: "Set your new password" })).toHaveCount(0)
  await c2.close()
})

test("#332 #333 fare routes: one fare for several destinations saves each route; a duplicate (same origin, destination and transport type, either direction) is refused with This transportation fare route already exists.; Active and Deactivated Routes tabs with Reactivate", async ({ page }) => {
  test.skip(true, "superseded by #380: grouped routes, From/To checklists with a preview, and Save Selected Routes for missing fares (covered by the #380 test)")
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture332.ts create (demo database)")
  test.setTimeout(420_000)
  await adminLogin(page)
  const A = "Alpha Cove (E2E 332)", B = "Bravo Falls (E2E 332)", C = "Charlie Peak (E2E 332)"
  const form = page.getByRole("form", { name: "Transportation Route" })
  async function add(from: string, tos: string[], types: string[], fare: string) {
    await page.goto(`${BASE}/admin/transport-routes/new`)
    await page.locator("#fromSpot").selectOption({ label: from })
    await page.locator("#toSpots").click()
    for (const t of tos) await page.getByRole("listbox", { name: "To Location" }).getByRole("option", { name: t }).click()
    await page.keyboard.press("Escape")
    await page.locator("#transportTypes").click()
    for (const t of types) await page.getByRole("listbox", { name: "Transport Type" }).getByRole("option", { name: t, exact: true }).click()
    await page.keyboard.press("Escape")
    await page.locator("#fare").fill(fare)
    await form.getByRole("button", { name: /Save/ }).click()
  }
  const rowsFor = (name: string) => page.getByRole("row").filter({ hasText: name })

  // #332: two destinations, one fare → two routes
  await add(A, [B, C], ["Bajaj"], "30")
  await expect(form.getByRole("status")).toContainText("2 fare routes saved.", { timeout: 60_000 })
  await expect(form.getByRole("alert")).toHaveCount(0)
  await shot(page, "332-a-two-destinations-saved")
  await page.goto(`${BASE}/admin/transport-routes?search=E2E%20332`)
  await expect(rowsFor(B).filter({ hasText: "Bajaj" })).toContainText("₱30")
  await expect(rowsFor(C).filter({ hasText: "Bajaj" })).toContainText("₱30")
  // #332: the same route again is refused
  await add(A, [B], ["Bajaj"], "99")
  await expect(form.getByRole("alert")).toContainText("This transportation fare route already exists.", { timeout: 60_000 })
  await shot(page, "332-b-duplicate-refused")
  // …also the other way round
  await add(C, [A], ["Bajaj"], "99")
  await expect(form.getByRole("alert")).toContainText("This transportation fare route already exists.", { timeout: 60_000 })
  // New ride type for both: the new ones save, the existing Bajaj routes are reported and keep their fare
  await add(A, [B, C], ["Bajaj", "Habal-habal"], "50")
  await expect(form.getByRole("status")).toContainText("2 fare routes saved.", { timeout: 60_000 })
  await expect(form.getByRole("alert")).toContainText("This transportation fare route already exists")
  await expect(form.getByRole("alert")).toContainText("Existing fares were not changed")
  await shot(page, "332-c-partly-new-partly-existing")
  await page.goto(`${BASE}/admin/transport-routes?search=E2E%20332`)
  await expect(rowsFor(B).filter({ hasText: "Bajaj" })).toContainText("₱30") // not overwritten
  await expect(rowsFor(B).filter({ hasText: "Habal-habal" })).toContainText("₱50")
  await expect(page.getByRole("row").filter({ hasText: "E2E 332" })).toHaveCount(4)

  // #333: tabs, Deactivate moves a route to Deactivated Routes, Reactivate brings it back
  const tabs = page.getByRole("navigation", { name: "Fare route lists" })
  await expect(tabs.getByRole("link", { name: /Active Routes/ })).toHaveAttribute("aria-current", "page")
  await rowsFor(B).filter({ hasText: "Habal-habal" }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Deactivate" }).click()
  await expect(page.getByRole("dialog")).toContainText("Nothing is deleted")
  await page.getByRole("dialog").getByRole("button", { name: "Deactivate" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 60_000 })
  await expect(page.locator("tr", { hasText: B }).filter({ hasText: "Habal-habal" })).toHaveCount(0, { timeout: 60_000 })
  await tabs.getByRole("link", { name: /Deactivated Routes/ }).click()
  await expect(page).toHaveURL(/tab=deactivated/)
  const deact = rowsFor(B).filter({ hasText: "Habal-habal" })
  await expect(deact).toBeVisible({ timeout: 60_000 })
  await expect(deact).toContainText("₱50")
  await shot(page, "333-a-deactivated-routes-tab")
  // A duplicate of a deactivated route points to Reactivate
  await add(A, [B], ["Habal-habal"], "70")
  await expect(form.getByRole("alert")).toContainText("reactivate it in the Deactivated Routes tab", { timeout: 60_000 })
  await page.goto(`${BASE}/admin/transport-routes?tab=deactivated&search=E2E%20332`)
  await rowsFor(B).filter({ hasText: "Habal-habal" }).getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: "Reactivate" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Reactivate" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 60_000 })
  await expect(page.locator("tr", { hasText: B }).filter({ hasText: "Habal-habal" })).toHaveCount(0, { timeout: 60_000 })
  await page.goto(`${BASE}/admin/transport-routes?search=E2E%20332`)
  await expect(rowsFor(B).filter({ hasText: "Habal-habal" })).toContainText("₱50")
  await shot(page, "333-b-reactivated")
})

test("#319 #320 #321 saved itineraries: My Saved Itineraries beside Plan My Itinerary (Itinerary page only), the whole card opens the itinerary (no View Itinerary button), delete asks Are you sure…, a storage notice, and an empty message", async ({ page }) => {
  test.setTimeout(240_000)
  // #321: the button on the Itinerary page, not on the homepage
  await page.goto(`${BASE}/`)
  await expect(page.getByRole("link", { name: /Plan My Itinerary/ })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("link", { name: "My Saved Itineraries" })).toHaveCount(0)
  await page.goto(`${BASE}/itinerary`)
  const plan = page.getByRole("button", { name: /Plan My Itinerary/ })
  const saved = page.getByRole("link", { name: "My Saved Itineraries" })
  await expect(saved).toBeVisible({ timeout: 60_000 })
  const [pb, sb] = [(await plan.boundingBox())!, (await saved.boundingBox())!]
  expect(Math.abs(pb.height - sb.height)).toBeLessThan(2) // same height
  expect(Math.abs(pb.y - sb.y)).toBeLessThan(2) // side by side
  expect(sb.x).toBeGreaterThan(pb.x + pb.width)
  await expect(saved).toHaveCSS("background-color", "rgba(0, 0, 0, 0)") // transparent with a white border
  await expect(saved.locator("svg.lucide-bookmark")).toHaveCount(1)
  await shot(page, "321-a-my-saved-itineraries-button")

  // Empty state and the storage notice (no account, no new itinerary needed)
  await saved.click()
  await expect(page).toHaveURL(/\/itinerary\/saved$/, { timeout: 60_000 })
  await expect(page.getByText("You have no saved itineraries yet.")).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("note")).toContainText("Your saved itineraries are accessible through this browser. Clearing your browser data or switching devices may make them unavailable. Download your itinerary as PDF or PNG to keep a personal copy.")
  await shot(page, "321-b-empty")

  // A saved itinerary (an Explore one saved by key, as Save Itinerary does)
  await page.goto(`${BASE}/itinerary/explore`)
  const first = page.getByRole("main").locator('a[href^="/itinerary/explore/"]').first()
  await expect(first).toBeVisible({ timeout: 60_000 })
  const key = (await first.getAttribute("href"))!.split("/").pop()!.split("?")[0]
  await page.evaluate((k) => localStorage.setItem("ln-saved-itineraries", JSON.stringify([{ key: k, name: "", savedAt: new Date().toISOString() }])), key)
  await page.goto(`${BASE}/itinerary/saved`)
  const card = page.getByRole("list", { name: "Saved itineraries" }).getByRole("listitem").first()
  await expect(card).toBeVisible({ timeout: 60_000 })
  // #319: no View Itinerary button; the card is the link
  await expect(card.getByRole("link", { name: "View Itinerary" })).toHaveCount(0)
  await expect(card.getByRole("link")).toHaveCount(1)
  await shot(page, "319-a-card")
  // #320: Delete asks first; Cancel keeps it
  await card.getByRole("button", { name: /^Delete / }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toContainText("Are you sure you want to delete this saved itinerary?")
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Delete" })).toBeVisible()
  await page.waitForTimeout(300)
  await shot(page, "320-a-delete-confirmation")
  await dialog.getByRole("button", { name: "Cancel" }).click()
  await expect(card).toBeVisible()
  // Clicking anywhere on the card opens the itinerary
  const box = (await card.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + 40) // on the cover image
  await expect(page).toHaveURL(/\/itinerary\?saved=/, { timeout: 60_000 })
  await expect(page.getByRole("region", { name: "Itinerary header" })).toBeVisible({ timeout: 90_000 })
  // Delete confirmed removes it from this browser
  await page.goto(`${BASE}/itinerary/saved`)
  await card.getByRole("button", { name: /^Delete / }).click()
  await dialog.getByRole("button", { name: "Delete" }).click()
  await expect(page.getByText("You have no saved itineraries yet.")).toBeVisible({ timeout: 60_000 })
})

test("#322 #323 Explore Other Itineraries: no Apply button, Most Used (successful uses) first and by default, search/sort/filters work together; a copied or untouched itinerary can be saved but not shared (Customize this itinerary before sharing…), a changed or own one can", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "saves shared itineraries (demo database)")
  test.setTimeout(480_000)
  const title = `Use Count ${Date.now().toString(36)}`
  const finalize = async () => {
    const hero = page.getByRole("region", { name: "Itinerary header" })
    await hero.getByRole("button", { name: /Finalize Itinerary/ }).click({ timeout: 90_000 })
    await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  }
  const openSave = async () => {
    await page.getByRole("button", { name: "Save Itinerary" }).first().click()
    return page.getByRole("dialog").filter({ hasText: "No account needed" })
  }
  // An own itinerary: sharing allowed
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Bolyok Spring"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await finalize()
  let save = await openSave()
  await expect(save.getByRole("checkbox", { name: /Share this itinerary/ })).toBeEnabled({ timeout: 60_000 })
  await save.getByLabel("Itinerary title").fill(title)
  await save.getByRole("checkbox", { name: /Share this itinerary/ }).check()
  await save.getByRole("button", { name: "Save Itinerary" }).click()
  await expect(page.getByRole("dialog").filter({ hasText: "Itinerary Saved" })).toBeVisible({ timeout: 60_000 })

  // #322: no Apply button; Most Used is the default sort; search applies as you type
  await page.goto(`${BASE}/itinerary/explore`)
  const form = page.getByRole("search", { name: "Find itineraries" })
  await expect(form).toBeVisible({ timeout: 60_000 })
  await expect(form.getByRole("button", { name: "Apply" })).toHaveCount(0)
  await expect(form.getByLabel("Sort")).toHaveValue("used")
  expect((await form.getByLabel("Sort").locator("option").first().innerText()).trim()).toBe("Sort: Most Used")
  const uses = async () => (await page.getByTestId("uses").allInnerTexts()).map((t) => Number(t.match(/\d+/)![0]))
  const u = await uses()
  expect(u).toEqual([...u].sort((a, b) => b - a))
  await shot(page, "322-a-most-used-default")
  await form.getByLabel("Search itineraries").fill(title)
  await expect(page).toHaveURL(new RegExp(`q=${title.replaceAll(" ", "\\+")}`), { timeout: 30_000 })
  const card = page.getByRole("listitem", { name: title })
  await expect(card.getByTestId("uses")).toHaveText("Used 0 times")

  // Use it (a copy) without changes: it can be saved privately, not shared (#323); it counts as a use (#322)
  await card.getByRole("link", { name: "Use This Itinerary" }).click()
  await expect(page.getByRole("region", { name: "Itinerary header" })).toContainText(title, { timeout: 90_000 })
  await finalize()
  save = await openSave()
  await expect(save.getByRole("checkbox", { name: /Share this itinerary/ })).toBeDisabled({ timeout: 60_000 })
  await expect(save).toContainText("Customize this itinerary before sharing it with other travelers.")
  await save.getByLabel("Itinerary title").fill(`${title} renamed`) // a new title alone isn't a change
  await expect(save.getByRole("checkbox", { name: /Share this itinerary/ })).toBeDisabled()
  await page.waitForTimeout(300)
  await shot(page, "323-a-copy-cannot-be-shared")
  await save.getByRole("button", { name: "Save Itinerary" }).click()
  await expect(page.getByRole("dialog").filter({ hasText: "Itinerary Saved" })).toBeVisible({ timeout: 60_000 })

  // The copy is private (not listed); the original now has 1 use; filters and sort keep each other
  await page.goto(`${BASE}/itinerary/explore?q=${encodeURIComponent(title)}`)
  await expect(page.getByRole("listitem", { name: title })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("listitem", { name: `${title} renamed` })).toHaveCount(0)
  await expect(page.getByRole("listitem", { name: title }).getByTestId("uses")).toHaveText("Used 1 time")
  await form.getByLabel("Trip Duration").selectOption("1")
  await expect(page).toHaveURL(/days=1/)
  await expect(page).toHaveURL(new RegExp(`q=${title.replaceAll(" ", "(\\+|%20)")}`))
  await form.getByLabel("Sort").selectOption("recent")
  await expect(page).toHaveURL(/sort=recent/)
  await expect(page).toHaveURL(/days=1/)
  await expect(form.getByLabel("Search itineraries")).toHaveValue(title)
  await shot(page, "322-b-search-filter-sort-together")
})

test("#324 visitor check-in: Province is a searchable list of every Philippine province (no free text), required for visitors from the Philippines", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "writes a test check-in (demo database)")
  test.setTimeout(240_000)
  await page.goto(`${BASE}/visit/mat-i-farm-trail-orchard-sample`)
  const choice = page.getByRole("radiogroup", { name: "Visit type" })
  if (await choice.isVisible({ timeout: 30_000 }).catch(() => false)) {
    await choice.getByRole("radio", { name: /^Tourist Spot Visit/ }).click()
    await page.getByRole("button", { name: "Next", exact: true }).click()
  }
  await expect(page.locator("#visitorName")).toBeVisible({ timeout: 60_000 })
  await page.locator("#visitorName").fill("Province Check (E2E 324)")
  await page.locator("#groupSize").fill("2")
  await page.locator("#maleCount").fill("1")
  await page.locator("#femaleCount").fill("1")
  await page.locator("#residence").fill("Cagayan de Oro City")
  const province = page.getByRole("combobox", { name: "Province" })
  await expect(province).toBeVisible()
  // Typing narrows the list; typed text alone isn't accepted
  await province.click()
  const list = page.getByRole("listbox", { name: "Province" })
  await expect(list.getByRole("option")).toHaveCount(83)
  await province.fill("misamis")
  await expect(list.getByRole("option")).toHaveText(["Misamis Occidental", "Misamis Oriental"])
  await page.waitForTimeout(200)
  await shot(page, "324-a-searchable-province")
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: /Submit Check-in/ }).click()
  await expect(page.getByText("Select your province from the list")).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole("heading", { name: "Check-In Successful!" })).toHaveCount(0)
  await shot(page, "324-b-province-required")
  // Picking from the list
  await province.click()
  await province.fill("oriental")
  await list.getByRole("option", { name: "Misamis Oriental", exact: true }).click()
  await expect(province).toHaveAttribute("placeholder", "Misamis Oriental")
  await expect(page.getByText("Select your province from the list")).toHaveCount(0)
  await page.getByRole("button", { name: /Submit Check-in/ }).click()
  await expect(page.getByRole("heading", { name: "Check-In Successful!" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "324-c-checked-in")
})

test("#318 Ready-Made Itinerary: Day 1 has 4 tourist spots by default when enough are available, with its schedule, routes and costs", async ({ page }) => {
  test.setTimeout(300_000)
  await openAutomated(page)
  await page.getByRole("dialog").getByRole("button", { name: /Complete Tourism Circuit — select theme/ }).click({ timeout: 60_000 })
  await generateReady(page)
  const header = page.getByRole("region", { name: "Itinerary header" })
  await expect(header).toBeVisible({ timeout: 120_000 })
  const stops = page.locator('[aria-label^="More options for "]')
  await expect(stops).toHaveCount(4, { timeout: 60_000 })
  // Each stop has its time; the trip has its route and costs
  const main = page.getByRole("main")
  await expect(main).toContainText("How to Get There")
  const times = await main.getByText(/^\d{1,2}:\d{2}\s?(AM|PM)/).allInnerTexts()
  expect(times.length).toBeGreaterThanOrEqual(4)
  await expect(main).toContainText(/Total|Estimated/)
  await shot(page, "318-a-ready-made-day1-four-spots", true)
})

test("#314 Tourist Spot details: a Travel Guide tab beside Overview, Things to Do, Accommodations, Amenities and Location & Contact opens the travel guide", async ({ page }) => {
  test.setTimeout(180_000)
  await page.goto(`${BASE}/destinations/${TTD_SPOT.slug}`)
  const tabs = page.getByRole("navigation", { name: "Destination sections" })
  await expect(tabs).toBeVisible({ timeout: 60_000 })
  const names = (await tabs.getByRole("link").allInnerTexts()).map((t) => t.trim())
  expect(names).toContain("Travel Guide")
  expect(names.indexOf("Travel Guide")).toBe(names.indexOf("Location & Contact") - 1)
  // Same look as the other tabs
  const cls = async (n: string) => (await tabs.getByRole("link", { name: n, exact: true }).getAttribute("class"))!.replace(/border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600\/30|border-emerald-200 bg-white text-stone-800 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800/, "")
  expect(await cls("Travel Guide")).toBe(await cls("Location & Contact"))
  await tabs.getByRole("link", { name: "Travel Guide", exact: true }).click()
  await expect(page).toHaveURL(/#travel-guide$/)
  await expect(tabs.getByRole("link", { name: "Travel Guide", exact: true })).toHaveAttribute("aria-current", "true")
  const guide = page.getByRole("region", { name: "Travel Guide" })
  await expect(guide).toBeInViewport()
  await page.waitForTimeout(800)
  await shot(page, "314-a-travel-guide-tab")
})

test("#315 Events: results follow the search as you type (no Search button); a date filter on the right of the search — All Dates, Upcoming, This Month, Custom Date (single-date calendar with Clear and Apply); category chips work with both", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture315.ts create (demo database)")
  test.setTimeout(300_000)
  const A = "Ongoing Fair (E2E 315)", B = "Soon Concert (E2E 315)", C = "Next Month Race (E2E 315)"
  await page.goto(`${BASE}/events`)
  const form = page.getByRole("search", { name: "Find events" })
  await expect(form).toBeVisible({ timeout: 60_000 })
  await expect(form.getByRole("button", { name: "Search" })).toHaveCount(0)
  const date = form.getByLabel("Date", { exact: true })
  await expect(date).toHaveValue("")
  expect((await date.locator("option").allInnerTexts()).map((t) => t.trim())).toEqual(["All Dates", "Upcoming", "This Month", "Custom Date"])
  const sb = (await form.getByLabel("Search events").boundingBox())!, db = (await date.boundingBox())!
  expect(db.x).toBeGreaterThan(sb.x + sb.width - 5) // on the right of the search
  const titles = async () => (await page.getByRole("main").locator("h3, h2").allInnerTexts()).map((t) => t.trim()).filter((t) => t.endsWith("(E2E 315)")).sort()
  // Typing filters by itself
  await form.getByLabel("Search events").fill("E2E 315")
  await expect(page).toHaveURL(/q=E2E/, { timeout: 30_000 })
  await expect.poll(titles).toEqual([A, B, C].sort())
  await shot(page, "315-a-search-as-you-type")
  // Upcoming: not started yet
  await date.selectOption("upcoming")
  await expect(page).toHaveURL(/when=upcoming/)
  await expect.poll(titles).toEqual([B, C].sort())
  // This Month
  await date.selectOption("month")
  await expect(page).toHaveURL(/when=month/)
  await expect.poll(titles).toEqual([A, B].sort())
  await expect(page.getByRole("dialog", { name: "Choose a date" })).toHaveCount(0) // the calendar only for Custom Date
  // Custom Date: a single-date calendar with Clear and Apply
  await date.selectOption("custom")
  const cal = page.getByRole("dialog", { name: "Choose a date" })
  await expect(cal).toBeVisible()
  await expect(cal.getByRole("button", { name: "Clear" })).toBeVisible()
  await expect(cal.getByRole("button", { name: "Apply" })).toBeDisabled()
  await expect(cal.getByText(/Start Date|End Date/)).toHaveCount(0)
  await cal.getByRole("button", { name: /Next Month/i }).click()
  await cal.getByRole("button", { name: /December 15th/ }).click()
  await page.waitForTimeout(200)
  await shot(page, "315-b-custom-date-calendar")
  await cal.getByRole("button", { name: "Apply" }).click()
  await expect(page).toHaveURL(/on=2026-12-15/)
  await expect.poll(titles).toEqual([C])
  // Category chips keep the search and date
  await page.getByRole("navigation", { name: "Event categories" }).getByRole("link", { name: "Festival" }).click()
  await expect(page).toHaveURL(/category=FESTIVAL/)
  await expect(page).toHaveURL(/on=2026-12-15/)
  await expect(page).toHaveURL(/q=E2E/)
  await expect.poll(titles).toEqual([])
  await page.getByRole("navigation", { name: "Event categories" }).getByRole("link", { name: "All", exact: true }).click()
  await expect(page).not.toHaveURL(/category=/, { timeout: 30_000 })
  await expect.poll(titles).toEqual([C])
  // Clear the date: all dates again
  await date.selectOption("custom")
  await page.getByRole("dialog", { name: "Choose a date" }).getByRole("button", { name: "Clear" }).click()
  await expect(page).not.toHaveURL(/on=/)
  await expect.poll(titles).toEqual([A, B, C].sort())
  await shot(page, "315-c-cleared")
})

test("#316 itinerary: View Full Expense Summary opens a larger view with each day's transportation fares, entrance fees and other costs, the other applicable costs and the total estimated trip cost", async ({ page }) => {
  test.setTimeout(300_000)
  await openAutomated(page)
  await page.getByRole("dialog").getByRole("button", { name: /Complete Tourism Circuit — select theme/ }).click({ timeout: 60_000 })
  await generateReady(page)
  await expect(page.getByRole("region", { name: "Itinerary header" })).toBeVisible({ timeout: 120_000 })
  await page.getByRole("button", { name: "View Full Expense Summary" }).click()
  const dlg = page.getByRole("dialog", { name: "Full Expense Summary" })
  await expect(dlg).toBeVisible()
  const day1 = dlg.getByRole("region", { name: "Day 1 expenses" })
  await expect(day1).toContainText("Transportation")
  await expect(day1).toContainText("Entrance Fee")
  await expect(dlg.getByRole("region", { name: "Trip-wide expenses" })).toContainText("Contingency")
  await expect(dlg.getByRole("region", { name: "Totals by category" })).toContainText("Entrance Fees")
  const total = dlg.getByRole("status", { name: "Total estimated trip cost" })
  await expect(total).toContainText("Grand Total (Estimated)") // #375
  // The day totals and the trip-wide subtotals add up to the total, which matches the page's estimate
  const money = (t: string) => Number(t.replace(/[^\d.]/g, "")) || 0
  const daySubs = await dlg.locator('section[aria-label^="Day "][aria-label$="expenses"] > h3 > span:last-child').allInnerTexts()
  const others = await dlg.getByRole("region", { name: "Trip-wide expenses" }).locator("h4 > span:last-child").allInnerTexts()
  const shown = money(await total.locator("span").last().innerText())
  expect(Math.abs(daySubs.concat(others).reduce((t, v) => t + money(v), 0) - shown)).toBeLessThan(1)
  const totalText = (await total.locator("span").last().innerText()).trim()
  await page.waitForTimeout(300)
  await shot(page, "316-a-full-expense-summary")
  await page.keyboard.press("Escape")
  await expect(page.getByRole("main").getByText(totalText).first()).toBeVisible() // the same total as the page's estimate
  await page.getByRole("button", { name: "View Full Expense Summary" }).click()
  // Readable on a phone too
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(dlg).toBeVisible()
  expect(await dlg.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "View Full Expense Summary" }).click()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await page.waitForTimeout(400)
  await shot(page, "316-b-phone")
})

test("#327 Manager Dashboard: key numbers, visitor trend and recent activity stay in the main view; detailed analytics are collapsible sections, collapsed by default, that expand to the manager's own data", async ({ browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture287.ts create (demo database)")
  test.setTimeout(300_000)
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/manager/login`)
  await m.locator('input[type="email"]').first().fill("e2e.qr.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eQrCodes287")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(`${BASE}/manager`, { timeout: 90_000 })
  const main = m.getByRole("main")
  // Main view: the manager's establishments, metric cards, trend, recent activity
  const mine = main.getByRole("region", { name: "Your establishments" })
  for (const n of ["Mat-i Farm Trail & Orchard (Sample)", "Baybay Homestay (Sample)", "Linangkayan Lutong Bahay (Sample)"]) await expect(mine.getByText(n)).toBeVisible({ timeout: 60_000 })
  for (const t of ["Visitors This Month", "Total Visitor Groups", "Average Rating", "Negative Feedback", "Visitor Trend (6 Months)", "Recent Visitors", "Recent Feedback"]) await expect(main.getByText(t, { exact: true }).first()).toBeVisible()
  // Detailed analytics: collapsed by default
  const detail = main.getByRole("region", { name: "Detailed analytics" })
  const titles = ["Feedback Sentiment", "Visitor Source — QR vs Manual", "Visitor Demographics", "Peak Visitor Analytics", "Peak Visiting Hours & Days"]
  const sections = detail.locator("details")
  await expect(sections).toHaveCount(titles.length)
  for (let i = 0; i < titles.length; i++) {
    await expect(sections.nth(i).locator("summary")).toHaveAttribute("aria-label", titles[i])
    await expect(sections.nth(i)).not.toHaveAttribute("open", /.*/)
  }
  await expect(detail.getByText("Peak Visiting Hours", { exact: true })).toBeHidden()
  await shot(m, "327-a-dashboard-collapsed", true)
  // Expand: the details are this manager's own data
  await detail.locator("summary").filter({ hasText: "Visitor Demographics" }).click()
  await expect(sections.nth(2)).toHaveAttribute("open", "")
  await detail.locator("summary").filter({ hasText: "Peak Visitor Analytics" }).click()
  await expect(sections.nth(3)).toHaveAttribute("open", "")
  await expect(sections.nth(3).getByText(/Mat-i Farm Trail|All my tourist spots|Busiest/).first()).toBeVisible({ timeout: 60_000 })
  await detail.locator("summary").filter({ hasText: "Peak Visiting Hours & Days" }).click()
  await expect(detail.getByText("Peak Visiting Hours", { exact: true })).toBeVisible()
  await m.waitForTimeout(800)
  await m.evaluate(() => window.scrollTo(0, 0))
  await m.screenshot({ path: `${OUT}/327-b-sections-expanded.png`, fullPage: true })
  // Collapse again
  await detail.locator("summary").filter({ hasText: "Visitor Demographics" }).click()
  await expect(sections.nth(2)).not.toHaveAttribute("open", /.*/)
  await ctx.close()
})

test("#334 How to Get There shows only the Admin's saved travel instructions (or \"Travel instructions not yet available.\"); a saved itinerary reopens with the Admin's latest changes, on the page and in the PNG", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture334.ts create (demo database)")
  test.setTimeout(480_000)
  const NEW = "E2E 334: Pay the habal-habal driver at the falls entrance."
  const guideOf = (name: string) => page.getByRole("main").getByRole("region", { name: `How to get to ${name}` })
  // The Admin's saved instructions, as the spot pages show them
  const adminSteps: Record<string, string[]> = {}
  for (const [slug, n] of [["kanapulan-falls", "Kanapulan Falls"], ["joehanz-swimming-pool", "Joehanz Swimming Pool"]]) {
    await page.goto(`${BASE}/destinations/${slug}`)
    const list = page.getByRole("region", { name: "Travel Guide" }).getByRole("list", { name: "Travel steps" }).getByRole("listitem")
    await expect(list.first()).toBeVisible({ timeout: 90_000 })
    adminSteps[n] = (await list.allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim())
  }
  // 1. Plan and save: each How to Get There lists exactly the Admin's steps, nothing added by the system
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Joehanz Swimming Pool"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero.getByRole("button", { name: /Finalize Itinerary/ })).toBeVisible({ timeout: 90_000 })
  await openRides(page)
  for (const n of ["Kanapulan Falls", "Joehanz Swimming Pool"]) {
    const items = guideOf(n).getByRole("list", { name: "Travel steps" }).getByRole("listitem")
    expect((await items.allInnerTexts()).map((t) => t.replace(/^\d+\s*/, "").trim())).toEqual(adminSteps[n])
    await expect(guideOf(n)).not.toContainText(/agree on the fare with the driver|Tricycles and habal-habal are common|parking may have a small fee/)
  }
  await guideOf("Kanapulan Falls").scrollIntoViewIfNeeded()
  await shot(page, "334-a-admin-instructions-only")
  await hero.getByRole("button", { name: /Finalize Itinerary/ }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await page.getByRole("button", { name: "Save Itinerary" }).first().click()
  const save = page.getByRole("dialog").filter({ hasText: "No account needed" })
  await save.getByLabel("Itinerary title").fill("E2E 334 Guide Sync")
  await save.getByRole("button", { name: "Save Itinerary" }).click()
  const done = page.getByRole("dialog").filter({ hasText: "Itinerary Saved" })
  await expect(done).toContainText("/itinerary?saved=", { timeout: 60_000 })
  const link = (await done.innerText()).match(/\/itinerary\?saved=[\w-]+/)![0]
  await done.getByRole("button", { name: "Close", exact: true }).first().click()

  // 2. The Admin changes the guides: a new instruction for Kanapulan Falls; Joehanz Swimming Pool's guide off
  const ids = JSON.parse(process.env.IDS_334 ?? "{}") as Record<string, string>
  const admin = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const a = await admin.newPage()
  await adminLogin(a)
  await a.goto(`${BASE}/admin/travel-guides/${ids["kanapulan-falls"]}/edit`)
  const form = a.getByRole("form", { name: "Travel Guide" })
  const instructions = form.getByRole("region", { name: "How to Get There" })
  await expect(instructions).toBeVisible({ timeout: 60_000 })
  const count = await instructions.getByRole("textbox").count()
  await instructions.getByRole("button", { name: "Add Instruction" }).click()
  await instructions.getByRole("textbox", { name: `Instruction ${count + 1}` }).fill(NEW)
  await expect(a.getByRole("complementary", { name: "Live Preview" })).toContainText(NEW)
  await shot(a, "334-b-admin-edits-instructions", true)
  await form.getByRole("button", { name: "Update Travel Guide" }).click()
  await expect(form.getByRole("status")).toContainText("Changes saved.", { timeout: 60_000 })
  await a.goto(`${BASE}/admin/travel-guides/${ids["joehanz-swimming-pool"]}/edit`)
  await expect(form).toBeVisible({ timeout: 60_000 })
  await form.locator("#guideActive").uncheck()
  await form.getByRole("button", { name: "Update Travel Guide" }).click()
  await expect(form.getByRole("status")).toContainText("Changes saved.", { timeout: 60_000 })
  await admin.close()

  // 3. The saved itinerary reopens with the latest: the new instruction, and "not yet available"
  await page.goto(`${BASE}${link}`)
  await expect(hero).toBeVisible({ timeout: 90_000 })
  await openRides(page)
  await expect(guideOf("Kanapulan Falls")).toContainText(NEW, { timeout: 60_000 })
  const none = guideOf("Joehanz Swimming Pool")
  await expect(none).toContainText("Travel instructions not yet available.")
  await expect(none.getByRole("list", { name: "Travel steps" }).getByRole("listitem")).toHaveCount(0)
  await expect(none.getByLabel("Travel to this stop")).toContainText(/km/) // the route facts stay
  await none.scrollIntoViewIfNeeded()
  await shot(page, "334-c-saved-itinerary-latest")

  // 4. The PNG says the same
  await page.evaluate(() => {
    const w = window as unknown as { __exports: string[] }
    w.__exports = []
    new MutationObserver(() => {
      const el = document.querySelector('[aria-label="Itinerary export"]') as HTMLElement | null
      if (el) w.__exports.push(el.innerText)
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole("button", { name: "Save As" }).click()
  const [png] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PNG" }).click()])
  await png.saveAs(`${OUT}/334-d-itinerary.png`)
  const text = await page.evaluate(() => (window as unknown as { __exports: string[] }).__exports.at(-1) ?? "")
  expect(text).toContain(NEW)
  expect(text).toContain("Travel instructions not yet available.")
})

test("#358 approved registrations fill their own fields (fees, hours, category, amenities, links, notes; meals, tags, prices, wait time) with nothing to re-enter; dining QR Codes show only the Review QR", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES || !process.env.IDS_358, "needs tests/e2e/support/fixture358.ts create and fixture287.ts create (demo database)")
  test.setTimeout(360_000)
  const ids = JSON.parse(process.env.IDS_358!) as { spot: string; dining: string; category: string; amenities: string[]; activity: string; tags: string[] }
  await adminLogin(page)
  const approve = async (id: string) => {
    await page.goto(`${BASE}/admin/applications/${id}`)
    await page.getByRole("button", { name: "Approve Application" }).click({ timeout: 60_000 })
    await page.getByRole("dialog").getByRole("button", { name: "Approve Application" }).click()
    await expect(page.getByText("Application Approved")).toBeVisible({ timeout: 90_000 })
  }
  const openEdit = async (list: string, name: string) => {
    await page.goto(`${BASE}/admin/${list}?search=${encodeURIComponent(name)}`)
    await page.getByRole("row", { name: new RegExp(name) }).getByRole("button").last().click({ timeout: 60_000 })
    await page.getByRole("menuitem", { name: /Edit/ }).first().click()
    await expect(page.locator("#description")).toBeVisible({ timeout: 60_000 })
  }

  // Tourist spot
  await approve(ids.spot)
  await openEdit("destinations", "E2E 358 Registration Falls")
  await expect(page.locator("#description")).toHaveValue("A throwaway registration for the #358 e2e test.") // the applicant's own text, no appended list
  await page.getByRole("tab", { name: "Pricing & Hours" }).click()
  await expect(page.locator("#adultFee")).toHaveValue("50")
  await expect(page.locator("#childFee")).toHaveValue("25")
  await expect(page.locator("#seniorFee")).toHaveValue("40")
  await page.getByRole("tab", { name: "Amenities" }).click()
  for (const a of ids.amenities) await expect(page.getByRole("button", { name: a, exact: true })).toHaveAttribute("aria-pressed", "true")
  await page.getByRole("tab", { name: "Links & Contact" }).click()
  await expect(page.locator("#contactEmail")).toHaveValue("falls358@example.com")
  await expect(page.locator("#website")).toHaveValue("https://falls358.example.com")
  await expect(page.locator("#facebookUrl")).toHaveValue("https://facebook.com/falls358")
  await expect(page.locator("#googleMapsUrl")).toHaveValue("https://maps.google.com/?q=falls358")
  await page.getByRole("tab", { name: "Tips & Notes" }).click()
  await expect(page.locator('textarea[name="safetyNotes"]')).toHaveValue("Slippery rocks near the pool.")
  await expect(page.locator('textarea[name="travelTips"]')).toHaveValue("Come early in the morning.")
  await expect(page.locator('textarea[name="rulesAndRegulations"]')).toHaveValue("No littering.")
  await page.getByRole("tab", { name: "review" }).click()
  const review = page.getByRole("main")
  await expect(review).toContainText(ids.category)
  await expect(review).toContainText("Adult: 50 · Child: 25 · Senior/PWD: 40")
  await expect(review).toContainText("08:00 – 17:00")
  await expect(review).toContainText(ids.amenities.join(", "))
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, "358-a-tourist-spot-fields-filled", true)

  // Dining
  await approve(ids.dining)
  await openEdit("dining", "E2E 358 Registration Eatery")
  await expect(page.locator("#description")).toHaveValue("A throwaway registration for the #358 e2e test.")
  for (const m of ["Breakfast", "Lunch"]) await expect(page.getByRole("button", { name: m, exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(page.getByRole("button", { name: "Dinner", exact: true })).toHaveAttribute("aria-pressed", "false")
  for (const t of ids.tags) await expect(page.getByRole("button", { name: t, exact: true })).toHaveAttribute("aria-pressed", "true")
  await expect(page.locator("#priceMin")).toHaveValue("80")
  await expect(page.locator("#priceMax")).toHaveValue("250")
  await expect(page.locator("#avgWaitMinutes")).toHaveValue("15")
  await expect(page.locator("#specialties")).toHaveValue("Kinilaw and grilled squid")
  await expect(page.locator("#notes")).toHaveValue("Cash only")
  await expect(page.locator("#facebookUrl")).toHaveValue("https://facebook.com/eatery358")
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, "358-b-dining-fields-filled", true)

  // Dining QR Codes: only the Review QR — no check-in section, notice or empty column
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/manager/login`)
  await m.locator('input[type="email"]').first().fill("e2e.qr.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eQrCodes287")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(`${BASE}/manager`, { timeout: 90_000 })
  await m.goto(`${BASE}/manager/qr-codes`)
  const dining = m.getByRole("region", { name: "Linangkayan Lutong Bahay (Sample)" })
  await expect(dining.getByRole("img", { name: /^Review QR code for/ })).toBeVisible({ timeout: 60_000 })
  await expect(dining.getByText(/Visitor Check-In|no Visitor Check-In/i)).toHaveCount(0)
  const spot = m.getByRole("region", { name: "Mat-i Farm Trail & Orchard (Sample)" })
  await expect(spot.getByText("Check-In & Review QR").first()).toBeVisible() // tourist spots keep theirs (#325)
  await dining.scrollIntoViewIfNeeded()
  await m.waitForTimeout(500)
  await dining.screenshot({ path: `${OUT}/358-c-dining-qr-only-review.png` })
  await ctx.close()
})

test("#325 one QR: tourist spots and accommodations check in first, then may rate and review or skip; no review without a check-in; dining keeps only its Feedback QR", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture287.ts create (demo database); clean up with cleanupReviews.ts and cleanupVisitors.ts")
  test.setTimeout(900_000)
  const checkIn = async (name: string) => {
    await expect(page.locator("#visitorName")).toBeVisible({ timeout: 60_000 })
    await page.locator("#visitorName").fill(name)
    await page.locator("#groupSize").fill("2")
    await page.locator("#maleCount").fill("1")
    await page.locator("#femaleCount").fill("1")
    await page.locator("#residence").fill("Cagayan de Oro City")
    await pickProvince(page)
    await page.getByRole("button", { name: /Submit Check-in/ }).click()
    await expect(page.getByRole("heading", { name: "Check-In Successful!" })).toBeVisible({ timeout: 60_000 })
  }

  // An old printed Review QR opens the check-in: no review form before checking in
  await page.goto(`${BASE}/review/kanapulan-falls`)
  await expect(page).toHaveURL(/\/visit\/kanapulan-falls$/, { timeout: 60_000 })
  await expect(page.getByRole("form", { name: /Review$/ })).toHaveCount(0)
  await expect(page.getByText("Want to leave a review?")).toHaveCount(0)

  // Check in → Rate & Review (optional) → submitted
  await checkIn("Review Flow (E2E delete me)")
  const rate = page.getByRole("region", { name: "Rate your visit" })
  await expect(rate).toContainText("Rating and review are optional.")
  await expect(rate.getByRole("button", { name: "Skip" })).toBeVisible()
  await shot(page, "325-a-checked-in-rate-or-skip")
  await rate.getByRole("button", { name: "Rate & Review" }).click()
  const form = page.getByRole("form", { name: "Tourist Spot Review" })
  await expect(form).toBeVisible()
  await form.getByRole("button", { name: "Rate 5 out of 5 stars" }).click()
  await form.locator("#comment").fill("Beautiful falls, worth the trip. (E2E delete me)")
  await shot(page, "325-b-review-after-check-in")
  await form.getByRole("button", { name: "Submit Review" }).click()
  await expect(page.getByRole("heading", { name: "Review Submitted Successfully!" })).toBeVisible({ timeout: 60_000 })
  await page.getByRole("button", { name: "Finish" }).click()
  await expect(page.getByRole("heading", { name: "Thank You!" })).toBeVisible()

  // Skip: the check-in alone is fine
  await page.getByRole("button", { name: "Log another group" }).click()
  await checkIn("Skip Flow (E2E delete me)")
  await page.getByRole("region", { name: "Rate your visit" }).getByRole("button", { name: "Skip" }).click()
  await expect(page.getByRole("heading", { name: "Thank You!" })).toBeVisible()
  await expect(page.getByRole("link", { name: /Explore More Destinations/ })).toBeVisible()
  await shot(page, "325-c-skipped")

  // Manager QR Codes: one QR per establishment
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/manager/login`)
  await m.locator('input[type="email"]').first().fill("e2e.qr.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eQrCodes287")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(`${BASE}/manager`, { timeout: 90_000 })
  await m.goto(`${BASE}/manager/qr-codes`)
  const spot = m.getByRole("region", { name: "Mat-i Farm Trail & Orchard (Sample)" })
  await expect(spot.getByText("Check-In & Review QR", { exact: true })).toBeVisible({ timeout: 300_000 })
  await expect(spot.getByRole("region", { name: "Feedback QR Code" })).toHaveCount(0)
  await expect(spot.getByText("/visit/mat-i-farm-trail-orchard-sample")).toBeVisible()
  const stay = m.getByRole("region", { name: "Baybay Homestay (Sample)" })
  await expect(stay.getByText(/Check-In & Review QR/).first()).toBeVisible()
  await expect(stay.getByRole("region", { name: "Feedback QR Code" })).toHaveCount(0)
  const dining = m.getByRole("region", { name: "Linangkayan Lutong Bahay (Sample)" })
  await expect(dining.getByRole("region", { name: "Feedback QR Code" })).toBeVisible()
  await expect(dining.getByText(/Check-In/)).toHaveCount(0)
  const diningUrl = (await dining.getByText(/\/dining\/review\//).first().innerText()).trim()
  await m.screenshot({ path: `${OUT}/325-d-manager-one-qr-each.png`, fullPage: true })
  await ctx.close()

  // Dining: its Feedback QR opens the review directly (no check-in), for that dining only
  await page.goto(`${BASE}${diningUrl.replace(/^https?:\/\/[^/]+/, "")}`)
  const services = page.getByRole("list", { name: "Services to review" })
  const dForm = page.getByRole("form", { name: "Dining Review" })
  await expect(dForm.or(services)).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("button", { name: /^Tourist Spot|^Accommodation/ })).toHaveCount(0) // dining only
  await shot(page, "325-e-dining-feedback-qr")
})

test("#313 one carousel image viewer system-wide: previous/next beside the photo (never on it), slide indicators and a counter under it, keys and swipe; public pages, Admin and Manager", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES || !process.env.APP_313, "needs tests/e2e/support/fixture313.ts create (demo database)")
  test.setTimeout(600_000)
  const checkViewer = async (name: string, phone = false) => {
    const viewer = page.getByRole("dialog", { name: "Photo viewer" })
    await expect(viewer).toBeVisible({ timeout: 60_000 })
    const carousel = viewer.getByRole("region", { name: /photos$/ })
    const frame = carousel.locator("img").first()
    await expect(frame).toHaveClass(/object-contain/)
    const [start, total] = (await carousel.getByLabel("Photo position").innerText()).split("/").map((x) => Number(x.trim()))
    expect(total).toBeGreaterThan(1)
    const dots = carousel.getByRole("group", { name: "Slide indicators" }).getByRole("button")
    if (total <= 15) await expect(dots).toHaveCount(total)
    await expect(dots.nth(start - 1)).toHaveAttribute("aria-current", "true")
    // The controls never cover the photo
    const box = (await frame.locator("..").boundingBox())!
    const prev = (await carousel.getByRole("button", { name: "Previous photo" }).boundingBox())!
    const next = (await carousel.getByRole("button", { name: "Next photo" }).boundingBox())!
    if (phone) {
      expect(prev.y).toBeGreaterThanOrEqual(box.y + box.height) // under the photo, with the indicators
      expect(next.y).toBeGreaterThanOrEqual(box.y + box.height)
    } else {
      expect(prev.x + prev.width).toBeLessThanOrEqual(box.x + 1) // left of the photo
      expect(next.x).toBeGreaterThanOrEqual(box.x + box.width - 1) // right of the photo
    }
    const dotsBox = (await carousel.getByRole("group", { name: "Slide indicators" }).boundingBox())!
    expect(dotsBox.y).toBeGreaterThanOrEqual(box.y + box.height) // indicators under the photo
    await dots.first().click()
    await expect(carousel.getByLabel("Photo position")).toHaveText(`1 / ${total}`)
    await carousel.getByRole("button", { name: "Next photo" }).click()
    await expect(carousel.getByLabel("Photo position")).toHaveText(`2 / ${total}`)
    await expect(dots.nth(1)).toHaveAttribute("aria-current", "true")
    if (total > 2) {
      await dots.nth(2).click()
      await expect(carousel.getByLabel("Photo position")).toHaveText(`3 / ${total}`)
    }
    await page.keyboard.press("ArrowLeft")
    await expect(carousel.getByLabel("Photo position")).not.toHaveText(`3 / ${total}`)
    await page.waitForTimeout(700)
    await imagesLoaded(page)
    await page.screenshot({ path: `${OUT}/${name}.png` })
    await page.keyboard.press("Escape")
    await expect(viewer).toHaveCount(0)
  }

  // Public: a tourist spot's photos
  await page.goto(`${BASE}/destinations/redgs-green-village-camping-site-wellness-hub`)
  const cover = page.getByRole("region", { name: /cover$/ })
  await cover.getByRole("button", { name: "Open photo full screen" }).click({ timeout: 120_000 })
  await checkViewer("313-a-spot-viewer-desktop")
  // Phone: the arrows sit with the indicators under the photo
  await page.setViewportSize({ width: 390, height: 844 })
  await cover.getByRole("button", { name: "Open photo full screen" }).click()
  await checkViewer("313-b-spot-viewer-phone", true)
  await page.setViewportSize({ width: 1440, height: 900 })

  // Admin: an application's photos open the same viewer (no new tab)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/applications/${process.env.APP_313}`)
  const thumbs = page.getByRole("list", { name: "Establishment photos" })
  await expect(thumbs.getByRole("button")).toHaveCount(4, { timeout: 120_000 })
  await thumbs.getByRole("button").first().click()
  await checkViewer("313-c-admin-application-photos")
})

test("#329 map-based address: a pin inside Naawan fills Barangay, Municipality, Province, latitude, longitude and the complete address, which update when the pin moves; Purok can be completed by hand; outside Naawan is refused; the same picker in registration, Admin and Manager forms", async ({ page }) => {
  test.setTimeout(600_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/dining/new`)
  const loc = page.getByRole("region", { name: "Location and address" })
  await expect(loc).toBeVisible({ timeout: 120_000 })
  await expect(loc.locator("#municipality")).toHaveValue("Naawan")
  await expect(loc.locator("#province")).toHaveValue("Misamis Oriental")
  await expect(loc.locator("#address")).toHaveAttribute("readonly", "")
  // Pin → everything fills in
  await pinOnMap(page)
  const brgy1 = await loc.locator("#barangay").inputValue()
  expect(brgy1).not.toBe("")
  const lat1 = await loc.locator("#latitude").inputValue()
  expect(lat1).toMatch(/^8\.\d{6}$/)
  expect(await loc.locator("#longitude").inputValue()).toMatch(/^124\.\d{6}$/)
  // The Purok too, when the map knows it
  const mapPurok = await loc.locator("#purok").inputValue()
  await expect(loc.locator("#address")).toHaveValue(`${mapPurok ? `${mapPurok}, ` : ""}Brgy. ${brgy1}, Naawan, Misamis Oriental`)
  // Purok corrected by hand, written one way
  await loc.locator("#purok").fill("prk 7")
  await loc.locator("#purok").blur()
  await expect(loc.locator("#purok")).toHaveValue("Purok 7")
  await expect(loc.locator("#address")).toHaveValue(`Purok 7, Brgy. ${brgy1}, Naawan, Misamis Oriental`)
  await loc.scrollIntoViewIfNeeded()
  await shot(page, "329-a-pin-fills-address", true)
  // Moving the pin updates the coordinates and the address
  await pinOnMap(page, -70, 40)
  await expect(loc.locator("#latitude")).not.toHaveValue(lat1)
  const brgy2 = await loc.locator("#barangay").inputValue()
  await expect(loc.locator("#address")).toHaveValue(new RegExp(`Brgy\\. ${brgy2}, Naawan, Misamis Oriental$`))
  // Barangay can be corrected by hand
  await loc.locator("#barangay").selectOption("Poblacion")
  await expect(loc.locator("#address")).toHaveValue(/Brgy\. Poblacion, Naawan, Misamis Oriental$/)
  // Outside Naawan: refused, nothing changes
  const before = await loc.locator("#latitude").inputValue()
  const map = loc.locator(".leaflet-container")
  const box = (await map.boundingBox())!
  await page.mouse.click(box.x + 4, box.y + 4)
  await expect(loc.getByText(/outside Naawan/).first()).toBeVisible({ timeout: 15_000 })
  await expect(loc.locator("#latitude")).toHaveValue(before)
  await shot(page, "329-b-outside-naawan-refused", true)

  // The same picker: public registration and Admin Add Tourist Spot / Accommodation
  for (const path of ["/register", "/admin/destinations/new", "/admin/accommodations/new"]) {
    await page.goto(`${BASE}${path}`)
    if (path === "/admin/destinations/new") await page.getByRole("tab", { name: "location" }).click({ timeout: 120_000 })
    await expect(page.getByRole("region", { name: "Location and address" })).toBeVisible({ timeout: 120_000 })
    await pinOnMap(page)
    await expect(page.locator("#barangay")).not.toHaveValue("")
    if (path === "/register") { await page.getByRole("region", { name: "Location and address" }).scrollIntoViewIfNeeded(); await shot(page, "329-c-registration") }
  }
})

test("#317 day-by-day planning: Trip Details first, then 2–4 tourist spots for each day (no spot on two days, picks kept when going back), then Schedule & Visit Time, then Preferences; the route order only arranges each day", async ({ page }) => {
  test.setTimeout(600_000)
  const days = [["Kanapulan Falls", "Mahanggob Water Park"], ["Joehanz Swimming Pool", "Naawan Boulevard"], ["Bolyok Spring", "Elson's Peak"]]
  await openPlanner(page, "Choose My Tourist Spots")
  const dlg = page.getByRole("dialog")
  // Step 1 — Trip Details
  const steps = dlg.getByRole("list", { name: "Planner steps" }).getByRole("listitem")
  await expect(steps.nth(0)).toHaveAttribute("aria-current", "step", { timeout: 60_000 })
  await expect(steps).toHaveText([/Trip Details/, /Tourist Spots/, /Preferences/])
  for (const f of ["Number of Days", "Starting Point", "Travel Date"]) await expect(dlg.getByLabel(f)).toBeVisible()
  await dlg.getByLabel("Number of Days").selectOption("3")
  await shot(page, "317-a-step1-trip-details")
  await dlg.getByRole("button", { name: "Next: Tourist Spots" }).click()

  // Step 2 — Day 1: 2 to 4 spots
  await expect(steps.nth(1)).toHaveAttribute("aria-current", "step")
  await expect(dlg.getByText("Choose Tourist Spots for Day 1")).toBeVisible()
  await expect(dlg.getByText("Day 1 of 3")).toBeVisible()
  const next = dlg.getByRole("button", { name: "Next: Day 2" })
  await expect(next).toBeDisabled()
  const search = dlg.getByRole("textbox", { name: "Search tourist spots" })
  const pick = async (name: string) => { await search.fill(name); await dlg.getByRole("button", { name, exact: true }).click(); await search.fill("") }
  await pick(days[0][0])
  await expect(next).toBeDisabled() // at least 2
  await pick(days[0][1])
  await expect(next).toBeEnabled()
  await expect(dlg.getByRole("status", { name: "Selected for this day" })).toHaveText(/Selected for Day 1: 2 spots/)
  await expect(dlg).toContainText("Minimum: 2")
  await expect(dlg).toContainText("Maximum: 4")
  // At most 4: a fifth can't be picked
  await pick("Naawan Town Hall"); await pick("Berteri Resort")
  await expect(dlg.getByRole("button", { name: "La Concepcion Beach Resort", exact: true })).toBeDisabled()
  await pick("Naawan Town Hall"); await pick("Berteri Resort") // back to 2
  await expect(dlg.getByRole("combobox", { name: /Day for/ })).toHaveCount(0) // no dropdown for the day
  await shot(page, "317-b-day1-selection")
  await next.click()

  // Day 2: Day 1's spots can't be picked again
  await expect(dlg.getByText("Choose Tourist Spots for Day 2")).toBeVisible()
  await search.fill(days[0][0])
  await expect(dlg.getByRole("button", { name: days[0][0], exact: true })).toBeDisabled()
  await expect(dlg.getByRole("button", { name: days[0][0], exact: true })).toContainText("Day 1")
  await search.fill("")
  for (const n of days[1]) await pick(n)
  await shot(page, "317-c-day2-no-duplicates")
  await dlg.getByRole("button", { name: "Next: Day 3" }).click()
  for (const n of days[2]) await pick(n)
  // Back to Day 2: its picks are kept
  await dlg.getByRole("button", { name: "Back: Day 2" }).click()
  for (const n of days[1]) { await search.fill(n); await expect(dlg.getByRole("button", { name: n, exact: true })).toHaveAttribute("aria-pressed", "true") }
  await search.fill("")
  await dlg.getByRole("button", { name: "Next: Day 3" }).click()
  for (const n of days[2]) { await search.fill(n); await expect(dlg.getByRole("button", { name: n, exact: true })).toHaveAttribute("aria-pressed", "true") }
  await search.fill("")
  await dlg.getByRole("button", { name: "Review Schedule" }).click()

  // Schedule & Visit Time: grouped by day, editable times, Auto Set Schedule, estimated trip time
  const sched = dlg.getByRole("region", { name: "Schedule & Visit Time" })
  await expect(sched).toBeVisible()
  await expect(dlg.getByRole("button", { name: "Next: Preferences" })).toBeEnabled({ timeout: 90_000 })
  for (let d = 0; d < 3; d++) {
    const day = sched.getByRole("region", { name: `Day ${d + 1}` })
    for (const n of days[d]) await expect(day.getByRole("listitem", { name: n })).toBeVisible()
    await expect(day.getByRole("listitem")).toHaveCount(2)
  }
  await expect(sched.getByRole("button", { name: "Auto Set Schedule" })).toBeVisible()
  await expect(sched).toContainText(/Estimated Trip Time: ~\d+ hrs\/day/)
  await expect(sched.getByLabel(`Arrival at ${days[0][0]}`)).toBeVisible()
  await expect(sched.getByLabel(`Visit length at ${days[0][0]}`)).toBeVisible()
  await expect(dlg.getByRole("region", { name: "Selected destinations" })).toHaveCount(0) // no duplicate overview
  await shot(page, "317-d-schedule-and-visit-time")

  // Step 3 — Preferences; Back returns to the schedule
  await dlg.getByRole("button", { name: "Next: Preferences" }).click()
  await expect(steps.nth(2)).toHaveAttribute("aria-current", "step")
  await dlg.getByRole("button", { name: "Back: Schedule & Visit Time" }).click()
  await expect(sched).toBeVisible()
  await fillPanels(page, { priority: "Farthest First" })

  // The itinerary keeps every spot on its day
  for (let d = 0; d < 3; d++) {
    if (d > 0) await page.getByRole("button", { name: new RegExp(`^Day ${d + 1}\\b`) }).first().click()
    const route = page.getByRole("region", { name: `Day ${d + 1} Route` })
    await expect(route).toBeVisible({ timeout: 60_000 })
    // "start → stop → stop": the first name is where the day sets out from
    const stops = (await route.locator("p").first().innerText()).split(" → ").slice(1).map((x) => x.trim())
    expect(stops.sort()).toEqual([...days[d]].sort())
  }
  await page.evaluate(() => window.scrollTo(0, 0))
  await shot(page, "317-e-itinerary-by-day")
})

test("#362 Events date filter: clicking the date menu or choosing All Dates, Upcoming or This Month never opens the calendar; only Custom Date does (and Change date reopens it)", async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto(`${BASE}/events`)
  const form = page.getByRole("search", { name: "Find events" })
  const date = form.getByLabel("Date", { exact: true })
  const cal = page.getByRole("dialog", { name: "Choose a date" })
  await expect(date).toBeVisible({ timeout: 90_000 })
  // Clicking the menu itself: no calendar
  await date.click()
  await page.waitForTimeout(500)
  await expect(cal).toHaveCount(0)
  await page.keyboard.press("Escape")
  for (const [v, label] of [["upcoming", "Upcoming"], ["month", "This Month"], ["", "All Dates"]]) {
    await date.selectOption(v)
    await page.waitForTimeout(400)
    await expect(cal, `${label} must not open the calendar`).toHaveCount(0)
    await date.click()
    await page.waitForTimeout(300)
    await expect(cal).toHaveCount(0)
    await page.keyboard.press("Escape")
  }
  await shot(page, "362-a-no-calendar-for-other-options")
  // Custom Date: the calendar
  await date.selectOption("custom")
  await expect(cal).toBeVisible()
  await shot(page, "362-b-custom-date-calendar")
  await cal.getByRole("gridcell").filter({ hasText: /^15$/ }).first().click()
  await cal.getByRole("button", { name: "Apply" }).click()
  await expect(cal).toHaveCount(0)
  await expect(page).toHaveURL(/on=\d{4}-\d{2}-15/)
  // With a custom date set, clicking the menu still doesn't pop the calendar; Change date does
  await date.click()
  await page.waitForTimeout(400)
  await expect(cal).toHaveCount(0)
  await page.keyboard.press("Escape")
  await form.getByRole("button", { name: "Change date" }).click()
  await expect(cal).toBeVisible()
})

test("#363 Explore Other Itineraries: the whole card opens the itinerary's details (no View Itinerary button); Use This Itinerary still works", async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto(`${BASE}/itinerary/explore`)
  const cards = page.getByRole("list", { name: "Shared itineraries" }).getByRole("listitem")
  await expect(cards.first()).toBeVisible({ timeout: 90_000 })
  const card = cards.first()
  const name = (await card.getAttribute("aria-label"))!
  await expect(page.getByRole("link", { name: "View Itinerary" })).toHaveCount(0)
  await expect(card.getByRole("link", { name: "Use This Itinerary" })).toBeVisible()
  await card.hover()
  await shot(page, "363-a-cards-no-view-button")
  // Clicking anywhere on the card (here its photo and its place list) opens the details
  const box = (await card.boundingBox())!
  await page.mouse.click(box.x + box.width / 2, box.y + 40)
  await expect(page).toHaveURL(/\/itinerary\/explore\/[\w-]+$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible({ timeout: 60_000 })
  await shot(page, "363-b-card-opened-details")
  await page.goBack()
  await expect(cards.first()).toBeVisible({ timeout: 60_000 })
  const used = (await cards.first().locator("p").filter({ hasText: /^Used \d+ time/ }).boundingBox())!
  await page.mouse.click(used.x + 10, used.y + used.height / 2) // the text itself, under the card's link
  await expect(page).toHaveURL(/\/itinerary\/explore\/[\w-]+$/, { timeout: 60_000 })
  await page.goBack()
  // Use This Itinerary keeps its own action
  await cards.first().getByRole("link", { name: "Use This Itinerary" }).click()
  await expect(page).toHaveURL(/\/itinerary\?use=[\w-]+$/, { timeout: 60_000 })
})

test("#364 Publication Schedule: end dates before the start are disabled in the calendar; a typed earlier end date or end time shows a message and the event can't be saved", async ({ page }) => {
  test.setTimeout(240_000)
  const day = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date(Date.now() + n * 86400_000))
  await adminLogin(page)
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: "Add Event" }).click({ timeout: 90_000 })
  const dlg = page.getByRole("dialog", { name: "Create Event" })
  await dlg.getByLabel("Publish start date").fill(day(5)); await dlg.getByLabel("Publish start time").fill("08:00")
  // The calendar disables every end date before the start
  await expect(dlg.getByLabel("Publish end date")).toHaveAttribute("min", day(5))
  // A typed earlier end date: message, can't save
  await dlg.getByLabel("Publish end date").fill(day(3)); await dlg.getByLabel("Publish end time").fill("18:00")
  const pub = dlg.getByRole("alert").filter({ hasText: /publication/i })
  await expect(pub).toHaveText("The publication's end date can't be earlier than its start date.")
  await expect(dlg.getByRole("button", { name: "Save Event" })).toBeDisabled()
  await dlg.getByLabel("Publish end date").scrollIntoViewIfNeeded()
  await shot(page, "364-a-end-date-before-start")
  // Same day, earlier end time: message, can't save
  await dlg.getByLabel("Publish end date").fill(day(5)); await dlg.getByLabel("Publish end time").fill("07:00")
  await expect(pub).toHaveText("The publication's end must be later than its start.")
  await expect(dlg.getByRole("button", { name: "Save Event" })).toBeDisabled()
  await shot(page, "364-b-end-time-before-start")
  // A valid range clears the message
  await dlg.getByLabel("Publish end date").fill(day(7))
  await expect(pub).toHaveCount(0)
  await shot(page, "364-c-valid-range")
})

test("#365 tourism report dates: future dates, months, quarters and years can't be picked; an end before the start or a future date blocks the report at once with a warning; a period with no records shows a warning instead of zero statistics", async ({ page }) => {
  test.setTimeout(300_000)
  const day = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date(Date.now() + n * 86400_000))
  const today = day(0), tomorrow = day(1)
  const thisYear = Number(today.slice(0, 4)), thisMonth = Number(today.slice(5, 7))
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
  await adminLogin(page)
  await page.goto(`${BASE}/admin/reports`)

  // Peak Visitor Analytics (Visitor Records): no future dates
  const peak = page.getByRole("region", { name: "Peak Visitor Analytics" })
  await expect(peak).toBeVisible({ timeout: 90_000 })
  await peak.getByRole("button", { name: "Custom Date Range" }).click()
  const from = peak.getByLabel("From", { exact: true }), to = peak.getByLabel("To", { exact: true })
  await expect(from).toHaveAttribute("max", today)
  await expect(to).toHaveAttribute("max", today)
  await from.fill(today); await to.fill(tomorrow) // typed past the calendar's limit
  await expect(peak.getByRole("alert")).toContainText("can't be in the future")
  await expect(peak.getByRole("button", { name: "Apply" })).toBeDisabled()
  await peak.scrollIntoViewIfNeeded()
  await shot(page, "365-a-peak-future-date-blocked")
  // A future range in the address: a warning, no statistics
  await page.goto(`${BASE}/admin/reports?peak=custom&peakFrom=${today}&peakTo=${tomorrow}`)
  await expect(peak.getByRole("alert").filter({ hasText: "Please select a valid date range" }).first()).toBeVisible({ timeout: 60_000 })
  await expect(peak.getByRole("group", { name: "Busiest Weekday" })).toHaveCount(0)

  // Report generator — Monthly: no future year or month
  const settings = page.locator("form").filter({ hasText: "Report Type" })
  const year = settings.getByRole("combobox", { name: "Year" })
  await year.click()
  await expect(page.getByRole("option", { name: String(thisYear + 1) })).toHaveCount(0)
  await expect(page.getByRole("option", { name: String(thisYear) })).toBeVisible()
  await page.keyboard.press("Escape")
  const month = settings.getByRole("combobox").nth(2)
  await month.click()
  if (thisMonth < 12) await expect(page.getByRole("option", { name: MONTHS[thisMonth] })).toHaveAttribute("data-disabled", "")
  await expect(page.getByRole("option", { name: MONTHS[thisMonth - 1] })).not.toHaveAttribute("data-disabled", "")
  await page.waitForTimeout(300)
  await shot(page, "365-b-monthly-future-months-disabled")
  await page.keyboard.press("Escape")

  // A period with no records: a warning instead of a report of zeros
  await year.click(); await page.getByRole("option", { name: "2020" }).click()
  await month.click(); await page.getByRole("option", { name: "January" }).click()
  await settings.getByRole("button", { name: "Generate Report" }).click()
  await expect(settings.getByRole("status", { name: "No records" })).toContainText("No visitor or feedback records were found for January 2020", { timeout: 60_000 })
  await expect(page.locator("#report-preview")).toHaveCount(0)
  await shot(page, "365-c-no-records-warning")

  // Quarterly: a quarter that hasn't started is disabled
  await settings.getByRole("combobox").first().click(); await page.getByRole("option", { name: "Quarterly" }).click()
  await year.click(); await page.getByRole("option", { name: String(thisYear) }).click()
  await settings.getByRole("combobox").nth(2).click()
  for (let q = 1; q <= 4; q++) {
    const opt = page.getByRole("option", { name: new RegExp(`^Q${q} `) })
    if ((q - 1) * 3 + 1 > thisMonth) await expect(opt).toHaveAttribute("data-disabled", "")
    else await expect(opt).not.toHaveAttribute("data-disabled", "")
  }
  await page.keyboard.press("Escape")

  // Custom: future days disabled in both calendars
  await settings.getByRole("combobox").first().click(); await page.getByRole("option", { name: "Custom Date Range" }).click()
  await settings.getByRole("button", { name: "Start date" }).click()
  const cal = page.locator("[data-radix-popper-content-wrapper]").last()
  const tmr = new Date(`${tomorrow}T00:00:00`)
  if (tmr.getMonth() === new Date(`${today}T00:00:00`).getMonth()) {
    const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`
    await expect(cal.getByRole("button", { name: new RegExp(`${MONTHS[tmr.getMonth()]} ${ord(tmr.getDate())}`) })).toBeDisabled()
    await expect(cal.getByRole("button", { name: new RegExp(`${MONTHS[tmr.getMonth()]} ${ord(Number(today.slice(8)))}`) })).toBeEnabled()
  }
  await page.waitForTimeout(300)
  await shot(page, "365-d-custom-future-days-disabled")
  await page.keyboard.press("Escape")
})

test("#379 Preferred Transportation offers no Tricycle (Choose My Tourist Spots and Personalize This Trip)", async ({ page }) => {
  test.setTimeout(300_000)
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park"])
  const dlg = page.getByRole("dialog")
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click({ timeout: 90_000 })
  const pref = dlg.getByRole("region", { name: "Preferred Transportation" })
  await expect(pref).toBeVisible()
  await expect(pref).not.toContainText("Tricycle")
  await expect(pref.getByRole("button").or(pref.getByRole("radio")).filter({ hasText: /Habal-habal|Bajaj|Motorcycle/ }).first()).toBeVisible()
  await pref.scrollIntoViewIfNeeded()
  await shot(page, "379-a-no-tricycle")
  // Personalize This Trip (a ready-made plan)
  await page.keyboard.press("Escape")
  await openAutomated(page)
  await dlg.getByRole("button", { name: /Complete Tourism Circuit/i }).click({ timeout: 60_000 })
  await generateReady(page)
  await page.getByRole("region", { name: "Itinerary header" }).getByRole("button", { name: "Personalize This Trip" }).click({ timeout: 90_000 })
  await throughDays(page)
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await expect(dlg.getByRole("region", { name: "Preferred Transportation" })).not.toContainText("Tricycle")
  await shot(page, "379-b-personalize-no-tricycle")
})

test("#377 a destination's ⋮ menu has only Remove Destination (no Move earlier, Move later or Move to Day); removing asks first and updates the schedule, route and cost", async ({ page }) => {
  test.setTimeout(300_000)
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park", "Joehanz Swimming Pool"])
  await fillPanels(page)
  const before = await page.getByRole("region", { name: "Day 1 Route" }).locator("p").first().innerText({ timeout: 60_000 })
  await page.getByRole("button", { name: "More options for Mahanggob Water Park" }).click()
  const menu = page.getByRole("menu")
  await expect(menu.getByRole("menuitem")).toHaveText([/Remove destination/i])
  await expect(menu).not.toContainText(/Move earlier|Move later|Move to Day/)
  await page.waitForTimeout(300)
  await shot(page, "377-a-menu-only-remove")
  await menu.getByRole("menuitem", { name: /Remove destination/i }).click()
  const confirm = page.getByRole("dialog").filter({ hasText: "Remove Mahanggob Water Park?" })
  await expect(confirm).toBeVisible()
  await expect(confirm).toContainText("Times and costs are recalculated without it.")
  await shot(page, "377-b-confirm-remove")
  await confirm.getByRole("button", { name: "Remove Destination" }).click()
  await expect(page.getByRole("button", { name: "More options for Mahanggob Water Park" })).toHaveCount(0, { timeout: 60_000 })
  const route = page.getByRole("region", { name: "Day 1 Route" }).locator("p").first()
  await expect(route).not.toHaveText(before)
  await expect(route).not.toContainText("Mahanggob Water Park")
  await expect(route).toContainText("Kanapulan Falls")
  await shot(page, "377-c-removed-updated")
})

test("#386 Things to Do Activity Review: no summary cards, no numbering column; search and filters right under the heading; Activity, Tourist Spot, Submitted By, Date Submitted, Status; rows still open the review", async ({ page }) => {
  test.setTimeout(240_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/activities`)
  const h1 = page.getByRole("heading", { level: 1, name: "Things to Do – Activity Review" })
  await expect(h1).toBeVisible({ timeout: 90_000 })
  for (const c of ["Total Activities", "Pending Approval", "Approved", "Rejected"]) await expect(page.getByRole("button", { name: new RegExp(`\\d+\\s*${c}`) })).toHaveCount(0)
  const table = page.getByRole("table", { name: "Activities to review" })
  await expect(table.getByRole("columnheader")).toHaveText(["Activity", "Tourist Spot", "Submitted By", "Date Submitted", "Status", ""])
  // The search sits right under the heading
  const search = page.getByLabel("Search activity")
  const [hb, sb] = [(await h1.boundingBox())!, (await search.boundingBox())!]
  expect(sb.y - (hb.y + hb.height)).toBeLessThan(120)
  await expect(page.getByRole("combobox", { name: "Tourist Spot" })).toBeVisible()
  await expect(page.getByRole("combobox", { name: "Status" })).toBeVisible()
  await shot(page, "386-a-simplified-review")
  // The review workflow is unchanged: a row opens the details
  await table.getByRole("row").nth(1).click()
  await expect(page.getByRole("dialog", { name: "Activity Details" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "386-b-details-open")
})

test("#384 Event and Publication Schedule accept only today or later: past days are disabled, a typed past date shows a message and can't be saved, and the server refuses it too", async ({ page }) => {
  test.setTimeout(240_000)
  const day = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date(Date.now() + n * 86400_000))
  await adminLogin(page)
  await page.goto(`${BASE}/admin/events-ads`)
  await page.getByRole("button", { name: "Add Event" }).click({ timeout: 90_000 })
  const dlg = page.getByRole("dialog", { name: "Create Event" })
  // Both calendars start at today
  for (const l of ["Event start date", "Publish start date"]) await expect(dlg.getByLabel(l)).toHaveAttribute("min", day(0))
  // Typed past dates: a message, Save disabled
  await dlg.getByLabel("Event start date").fill(day(-2)); await dlg.getByLabel("Event start time").fill("08:00")
  const sched = dlg.getByRole("region", { name: "Event Schedule" })
  await expect(dlg.getByRole("alert").filter({ hasText: "Past dates can't be used" }).first()).toBeVisible()
  await expect(dlg.getByRole("button", { name: "Save Event" })).toBeDisabled()
  void sched
  await dlg.getByLabel("Event start date").scrollIntoViewIfNeeded()
  await shot(page, "384-a-past-event-date")
  await dlg.getByLabel("Event start date").fill(day(3))
  await dlg.getByLabel("Publish start date").fill(day(-1)); await dlg.getByLabel("Publish start time").fill("08:00")
  await dlg.getByLabel("Publish end date").fill(day(4)); await dlg.getByLabel("Publish end time").fill("18:00")
  await expect(dlg.getByRole("alert").filter({ hasText: "Past dates can't be used" }).first()).toBeVisible()
  await expect(dlg.getByRole("button", { name: "Save Event" })).toBeDisabled()
  await shot(page, "384-b-past-publication-date")
  // Today and later: no message
  await dlg.getByLabel("Publish start date").fill(day(0))
  await expect(dlg.getByRole("alert").filter({ hasText: "Past dates can't be used" })).toHaveCount(0)
  await shot(page, "384-c-today-ok")
})

test("#378 How to Get There and Activities are full-width light green expandable buttons with an arrow, on every tourist spot card", async ({ page }) => {
  test.setTimeout(300_000)
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park"])
  await fillPanels(page)
  const main = page.getByRole("main")
  const how = main.locator("details > summary", { hasText: "How to Get There" })
  await expect(how.first()).toBeVisible({ timeout: 60_000 })
  expect(await how.count()).toBeGreaterThanOrEqual(2) // every spot
  const acts = main.locator("details > summary", { hasText: /^Activities \(\d+\)/ })
  await expect(acts.first()).toBeVisible()
  for (const s of [how.first(), acts.first()]) {
    const css = await s.evaluate((el) => { const c = getComputedStyle(el); return { bg: c.backgroundColor, color: c.color, radius: c.borderTopLeftRadius } })
    expect(css.bg).toBe("rgb(232, 245, 238)") // #E8F5EE
    expect(css.color).toBe("rgb(17, 92, 53)") // #115C35
    expect(parseFloat(css.radius)).toBeGreaterThan(6)
    await expect(s.locator("svg.lucide-chevron-down")).toHaveCount(1) // the dropdown arrow
    // Full width of its card
    const [b, card] = [(await s.boundingBox())!, (await s.locator("xpath=ancestor::article[1]").boundingBox())!]
    expect(b.width).toBeGreaterThan(card.width - 40)
  }
  await how.first().scrollIntoViewIfNeeded()
  await shot(page, "378-a-buttons-closed")
  // They open and close, with the same content as before
  await how.first().click()
  await expect(how.first().locator("xpath=..")).toHaveAttribute("open", "")
  await expect(main.getByRole("region", { name: "How to get to Kanapulan Falls" }).or(main.getByRole("region", { name: /^How to get to / }).first())).toBeVisible()
  await acts.first().click()
  await expect(acts.first().locator("xpath=..")).toHaveAttribute("open", "")
  await page.waitForTimeout(300)
  await shot(page, "378-b-buttons-open")
  await how.first().click()
  await expect(how.first().locator("xpath=..")).not.toHaveAttribute("open", /.*/)
})

test("#383 QR Codes: one centred card per establishment with its types under the name; a tourist spot and its accommodation share one card and one Check-In & Review QR; dining keeps its Feedback QR; Download, Print, Copy Link and Preview stay", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture287.ts create (demo database)")
  test.setTimeout(300_000)
  await adminLogin(page)
  // BEAT Naawan Resort is a tourist spot with an accommodation: one card, both types, one QR
  await page.goto(`${BASE}/admin/destinations?search=BEAT`)
  await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button").last().click({ timeout: 90_000 })
  await page.getByRole("menuitem", { name: /Edit/ }).first().click()
  const card = page.getByRole("region", { name: "QR Codes" })
  await expect(card.getByRole("list", { name: "Establishment types" })).toHaveText(/Tourist Spot\s*Accommodation/, { timeout: 90_000 })
  await expect(card.getByRole("img", { name: /Check-In & Review QR QR code for BEAT Naawan Resort/ })).toHaveCount(1)
  for (const b of ["Download", "Print", "Copy Link", "Preview"]) await expect(card.getByRole("link", { name: b }).or(card.getByRole("button", { name: b }))).toBeVisible()
  // The QR is centred in the card, which uses the page's width
  const [c, q] = [(await card.boundingBox())!, (await card.getByRole("img", { name: /QR code for/ }).boundingBox())!]
  expect(Math.abs(q.x + q.width / 2 - (c.x + c.width / 2))).toBeLessThan(20)
  await card.scrollIntoViewIfNeeded()
  await shot(page, "383-a-spot-and-accommodation-one-card")
  // Its accommodation's page shows the same one QR — no separate section or notice
  await page.goto(`${BASE}/admin/accommodations`)
  await page.getByRole("row", { name: /BEAT Naawan Resort/ }).getByRole("button").last().click({ timeout: 90_000 })
  await page.getByRole("menuitem", { name: /Edit/ }).first().click()
  const stay = page.getByRole("region", { name: "QR Codes" })
  await expect(stay.getByRole("img", { name: /Check-In & Review QR QR code for BEAT Naawan Resort/ })).toBeVisible({ timeout: 90_000 })
  await expect(stay).not.toContainText(/Guests check in and review with/)

  // Manager QR Codes page: one card each; dining keeps its Feedback QR
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/manager/login`)
  await m.locator('input[type="email"]').first().fill("e2e.qr.manager@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eQrCodes287")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(`${BASE}/manager`, { timeout: 90_000 })
  await m.goto(`${BASE}/manager/qr-codes`)
  const dining = m.getByRole("region", { name: "Linangkayan Lutong Bahay (Sample)" })
  await expect(dining.getByRole("list", { name: "Establishment types" })).toHaveText(/Dining/, { timeout: 120_000 })
  await expect(dining.getByRole("region", { name: "Feedback QR Code" })).toBeVisible()
  await m.screenshot({ path: `${OUT}/383-b-manager-qr-codes.png`, fullPage: true })
  await ctx.close()
})

test("#374 Personalize This Trip / Choose My Tourist Spots spot selection fits the screen: three columns, one scrollbar (the list), no horizontal scroll, the count and limits visible, Back and Review Schedule always fully visible", async ({ page }) => {
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 1366, height: 768 })
  await openAutomated(page)
  const dlg = page.getByRole("dialog")
  await dlg.getByRole("button", { name: /Complete Tourism Circuit/i }).click({ timeout: 60_000 })
  await generateReady(page)
  await page.getByRole("region", { name: "Itinerary header" }).getByRole("button", { name: "Personalize This Trip" }).click({ timeout: 90_000 })
  await expect(dlg.getByText("Choose Tourist Spots for Day 1")).toBeVisible({ timeout: 60_000 })
  const check = async (name: string) => {
    const vp = page.viewportSize()!
    const box = (await dlg.boundingBox())!
    expect(box.y).toBeGreaterThanOrEqual(0); expect(box.y + box.height).toBeLessThanOrEqual(vp.height + 1)
    expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(vp.width + 1)
    const next = dlg.getByRole("button", { name: /Review Schedule|Next: Day/ })
    const nb = (await next.boundingBox())!
    expect(nb.x + nb.width).toBeLessThanOrEqual(box.x + box.width) // not cut off
    expect(nb.y + nb.height).toBeLessThanOrEqual(vp.height)
    await expect(dlg.getByRole("button", { name: /^Back/ })).toBeInViewport()
    await expect(dlg.getByRole("status", { name: "Selected for this day" })).toBeInViewport()
    await expect(dlg).toContainText("Minimum: 2")
    // One vertical scrollbar (the list) and no horizontal scrolling
    const scroll = await dlg.evaluate((root) => {
      const els = [root, ...root.querySelectorAll("*")] as HTMLElement[]
      const v = els.filter((e) => { const o = getComputedStyle(e).overflowY; return (o === "auto" || o === "scroll") && e.scrollHeight > e.clientHeight + 1 }).length
      const h = els.filter((e) => { const o = getComputedStyle(e).overflowX; return (o === "auto" || o === "scroll") && e.scrollWidth > e.clientWidth + 1 }).length
      return { v, h }
    })
    expect(scroll.h).toBe(0)
    expect(scroll.v).toBeLessThanOrEqual(1)
    await shot(page, name)
  }
  // Three equal columns on desktop
  const cards = dlg.getByRole("group", { name: "Available tourist spots" }).getByRole("button")
  const xs = new Set<number>()
  for (let i = 0; i < 6; i++) xs.add(Math.round((await cards.nth(i).boundingBox())!.x))
  expect(xs.size).toBe(3)
  const widths = await Promise.all([0, 1, 2].map(async (i) => Math.round((await cards.nth(i).boundingBox())!.width)))
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThan(3)
  // Selected spots: green border, light green background
  const sel = dlg.getByRole("group", { name: "Available tourist spots" }).locator('button[aria-pressed="true"]').first()
  await expect(sel).toHaveCSS("background-color", "rgb(232, 245, 238)")
  await expect(sel).toHaveCSS("border-top-color", "rgb(17, 92, 53)")
  await check("374-a-desktop-fits")
  // A smaller laptop screen
  await page.setViewportSize({ width: 1024, height: 640 })
  await page.waitForTimeout(400)
  await check("374-b-small-laptop-fits")
  // Phone: one column, still one scrollbar and the buttons visible
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400)
  await check("374-c-phone-fits")
})

test("#382 homepage: search above Plan My Itinerary, Naawan Tourism Feedback beside it at the same height; charcoal glass search with a light green category list and off-white results; layout doesn't shift", async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto(`${BASE}/`)
  const search = page.getByRole("search", { name: "Search Naawan" })
  const plan = page.getByRole("link", { name: /Plan My Itinerary/ })
  const fb = page.getByRole("button", { name: "Naawan Tourism Feedback" })
  await expect(search).toBeVisible({ timeout: 90_000 })
  const [sb, pb, fbb] = [(await search.boundingBox())!, (await plan.boundingBox())!, (await fb.boundingBox())!]
  expect(sb.y + sb.height).toBeLessThan(pb.y) // the search is above Plan My Itinerary
  expect(Math.abs(fbb.y - pb.y)).toBeLessThan(3) // side by side
  expect(Math.abs(fbb.height - pb.height)).toBeLessThan(2) // the same height
  expect(fbb.x).toBeGreaterThan(pb.x + pb.width - 1)
  // Colours
  const bar = search.locator("div").first()
  await expect(bar).toHaveCSS("background-color", "rgba(32, 37, 37, 0.65)")
  await expect(bar).toHaveCSS("backdrop-filter", "blur(12px)")
  await expect(plan).toHaveCSS("background-color", "rgb(17, 92, 53)")
  await expect(fb).toHaveCSS("background-color", "rgb(232, 245, 238)")
  await expect(fb).toHaveCSS("color", "rgb(17, 92, 53)")
  await expect(page.getByLabel("Search destination")).toHaveCSS("color", "rgb(255, 255, 255)")
  await shot(page, "382-a-hero")
  // The category list: off-white, the selected one light green
  await page.getByRole("combobox", { name: "Search in" }).click()
  const list = page.getByRole("listbox")
  await expect(list.getByRole("option")).toHaveText(["All", "Tourist Spots", "Dining", "Accommodation"])
  await expect(list).toHaveCSS("background-color", "rgb(245, 246, 245)")
  await expect(list.getByRole("option", { name: "All" })).toHaveCSS("background-color", "rgb(232, 245, 238)")
  await page.waitForTimeout(300)
  await shot(page, "382-b-category-list")
  await list.getByRole("option", { name: "Tourist Spots" }).click()
  // Results: off-white, dark green category labels, light green hover; the hero doesn't move
  const before = (await plan.boundingBox())!.y
  await page.getByLabel("Search destination").fill("Falls")
  const results = page.getByRole("listbox", { name: "Search results" })
  await expect(results).toBeVisible()
  await expect(results).toHaveCSS("background-color", "rgb(245, 246, 245)")
  await expect(results.getByText("Tourist Spots", { exact: true })).toHaveCSS("color", "rgb(17, 92, 53)")
  expect(Math.abs((await plan.boundingBox())!.y - before)).toBeLessThan(1)
  await shot(page, "382-c-results")
  // Phone
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByLabel("Search destination").fill("")
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await shot(page, "382-d-phone")
})

test("#381 Event Details: two columns (images and About on the left, Event Information and Location on the right), uncropped images in the system carousel with thumbnails and full screen, one information card, outlined Share and solid View on Map", async ({ page }) => {
  test.setTimeout(240_000)
  await page.goto(`${BASE}/events`)
  const first = page.getByRole("main").locator('a[href^="/events/"]').first()
  await expect(first).toBeVisible({ timeout: 90_000 })
  await first.click()
  await expect(page).toHaveURL(/\/events\/[\w-]+$/, { timeout: 60_000 })
  const gallery = page.getByRole("region", { name: "Event images" })
  const info = page.getByRole("region", { name: "Event Information" })
  await expect(gallery).toBeVisible({ timeout: 60_000 })
  await expect(info).toBeVisible()
  // Left: images then About; right: information then location
  const [g, i] = [(await gallery.boundingBox())!, (await info.boundingBox())!]
  expect(i.x).toBeGreaterThan(g.x + g.width - 1)
  const about = page.getByRole("region", { name: "About the Event" })
  if (await about.count()) { const a = (await about.boundingBox())!; expect(Math.abs(a.x - g.x)).toBeLessThan(2); expect(a.y).toBeGreaterThan(g.y + g.height - 1) }
  const loc = page.getByRole("region", { name: "Event Location" })
  if (await loc.count()) { const l = (await loc.boundingBox())!; expect(Math.abs(l.x - i.x)).toBeLessThan(2); expect(l.y).toBeGreaterThan(i.y + i.height - 1) }
  // Images: whole (not cropped), carousel controls beside the photo
  await expect(gallery.locator("img").first()).toHaveClass(/object-contain/)
  const carousel = gallery.getByRole("region", { name: /photos$/ })
  await expect(carousel).toBeVisible()
  // One information card with labels
  for (const l of ["Date", "Time", "Entrance Fee"]) await expect(info.getByText(l, { exact: true })).toBeVisible()
  // Share outlined, View on Map solid dark green
  const share = page.getByRole("button", { name: /^Share/ })
  await expect(share).toHaveCSS("background-color", "rgb(255, 255, 255)")
  await expect(share).toHaveCSS("border-top-color", "rgb(17, 92, 53)")
  const map = page.getByRole("link", { name: /View on Map/ })
  if (await map.count()) { await expect(map).toHaveCSS("background-color", "rgb(17, 92, 53)"); await expect(map.locator("svg.lucide-external-link")).toHaveCount(1) }
  await imagesLoaded(page)
  await shot(page, "381-a-event-details", true)
  // Full screen
  await gallery.getByRole("button", { name: /full screen/ }).click()
  await expect(page.getByRole("dialog", { name: "Photo viewer" })).toBeVisible()
  await page.keyboard.press("Escape")
  // Phone: one column, no sideways scrolling
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(400)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
  await shot(page, "381-b-phone")
})

test("#375 #376 itinerary design: Trip Cost panel without the redundant breakdown, a dark green View Full Expense Summary, the summary in order with subtotals, neutral cards with outlined buttons, all menu photos in the carousel, white Day Route cards, neutral Important Notes; the PNG has the full summary", async ({ page }) => {
  test.setTimeout(400_000)
  await openAutomated(page)
  const dlg0 = page.getByRole("dialog")
  await dlg0.getByRole("button", { name: /Complete Tourism Circuit/i }).click({ timeout: 60_000 })
  await dlg0.getByLabel("Number of Days").selectOption("2", { timeout: 60_000 })
  await dlg0.getByRole("button", { name: "Stay overnight: Yes" }).click()
  await generateReady(page)
  // Meals on, so the suggested meals show apart
  await page.getByRole("region", { name: "Itinerary header" }).getByRole("button", { name: "Personalize This Trip" }).click({ timeout: 90_000 })
  await throughDays(page)
  await dlg0.getByRole("button", { name: /Next: Preferences/ }).click()
  await mealsOn(dlg0) // ready-made plans have meals on by default (#408)
  await dlg0.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })

  // Trip Cost panel (#375 / #376 §6)
  await expect(page.getByText("Trip Cost (Draft)")).toBeVisible()
  await expect(page.getByText("View Full Cost Breakdown")).toHaveCount(0)
  const cats = page.locator('dl[aria-label="Cost categories"] dt')
  const order = (await cats.allInnerTexts()).map((t) => t.split(/Confirmed|Estimated|Not selected/)[0].trim())
  const want = ["Entrance Fees", "Cottage Rental", "Transportation", "Activities", "Accommodation", "Other Expenses"]
  expect(order).toEqual(want.filter((w) => order.includes(w)))
  const btn = page.getByRole("button", { name: "View Full Expense Summary" })
  await expect(btn).toHaveCSS("background-color", "rgb(17, 92, 53)")
  await expect(btn).toHaveCSS("color", "rgb(255, 255, 255)")
  await expect(btn.locator("svg")).toHaveCount(0) // no eye or arrow icons
  const grand = page.getByText("Grand Total (Estimated)").first().locator("..")
  await expect(grand).toHaveCSS("background-color", "rgb(232, 245, 238)")
  await expect(page.getByLabel("Suggested meals").first()).toContainText("Not included in total")
  // Day Route cards and Important Notes (#376 §8–9)
  await expect(page.getByRole("region", { name: "Day 1 Route" })).toHaveCSS("background-color", "rgb(255, 255, 255)")
  const notes = page.locator("details").filter({ hasText: "Important Notes" }).first()
  await expect(notes).toHaveCSS("background-color", "rgb(255, 255, 255)")
  await page.getByRole("region", { name: "Itinerary header" }).scrollIntoViewIfNeeded()
  await imagesLoaded(page)
  await shot(page, "375-a-trip-cost-panel")

  // Dining and accommodation cards: neutral, outlined buttons (#376 §3–4)
  const meal = page.locator('article[aria-label^="Breakfast:"], article[aria-label^="Lunch:"], article[aria-label^="Dinner:"]').first()
  await expect(meal).toHaveCSS("background-color", "rgb(255, 255, 255)")
  await expect(meal).toContainText("not included in the trip total")
  const view = meal.getByRole("link", { name: /View dining page/ })
  if (await view.count()) { await expect(view).toHaveCSS("color", "rgb(17, 92, 53)"); expect(parseFloat(await view.evaluate((el) => getComputedStyle(el).borderTopWidth))).toBeGreaterThan(0) }
  const stay = page.locator('article[aria-label^="Check-in:"]').first()
  if (await stay.count()) { await expect(stay).toHaveCSS("background-color", "rgb(255, 255, 255)"); await expect(stay.getByRole("link", { name: /View accommodation page/ })).toBeVisible() }
  // Menu photos in the system carousel (#376 §5)
  const menuBtn = page.getByRole("button", { name: /View menu photo/ }).first()
  if (await menuBtn.count()) {
    await menuBtn.scrollIntoViewIfNeeded()
    await shot(page, "376-a-dining-card-outlined-buttons")
    await menuBtn.click()
    await expect(page.getByRole("dialog", { name: "Photo viewer" })).toBeVisible()
    await shot(page, "376-b-menu-photo-carousel")
    await page.keyboard.press("Escape")
  }

  // Full Expense Summary (#375)
  await btn.click()
  const dlg = page.getByRole("dialog", { name: "Full Expense Summary" })
  await expect(dlg).toBeVisible()
  const day1 = dlg.getByRole("region", { name: "Day 1 expenses" })
  const day1Cats = await day1.locator("section > h4 > span:first-child").allInnerTexts()
  const d1 = day1Cats.map((t) => t.replace(/Confirmed|Estimated|Optional/, "").trim())
  expect(d1).toEqual(["Entrance Fees", "Transportation", "Activities", "Accommodation"].filter((w) => d1.includes(w)))
  await expect(day1.getByText("Subtotal").first()).toBeVisible()
  const trip = await dlg.getByRole("region", { name: "Trip-wide expenses" }).locator("section > h4 > span:first-child").allInnerTexts()
  expect(trip.map((t) => t.replace(/Confirmed|Estimated|Optional/, "").trim())).toEqual(["Cottage Rental", "Other Expenses"])
  await expect(dlg.getByRole("region", { name: "Totals by category" })).toBeVisible()
  await expect(dlg.getByRole("status", { name: "Total estimated trip cost" })).toContainText("Grand Total (Estimated)")
  await page.waitForTimeout(300)
  await shot(page, "375-b-full-expense-summary")
  await page.keyboard.press("Escape")

  // PNG: the complete itemized summary
  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await page.evaluate(() => {
    const w = window as unknown as { __exports: string[] }
    w.__exports = []
    new MutationObserver(() => {
      const el = document.querySelector('[aria-label="Itinerary export"]') as HTMLElement | null
      if (el) w.__exports.push(el.innerText)
    }).observe(document.body, { childList: true, subtree: true })
  })
  await page.getByRole("button", { name: "Save As" }).click()
  const [png] = await Promise.all([page.waitForEvent("download", { timeout: 90_000 }), page.getByRole("menuitem", { name: "Save as PNG" }).click()])
  await png.saveAs(`${OUT}/375-c-itinerary.png`)
  const text = await page.evaluate(() => (window as unknown as { __exports: string[] }).__exports.at(-1) ?? "")
  // (innerText follows the headings' uppercase styling, so the check ignores case)
  for (const t of ["Full Expense Summary", "Entrance Fees", "Subtotal", "Other Expenses", "Totals by Category", "Grand Total (Estimated)", "Contingency Fund"]) expect(text.toLowerCase()).toContain(t.toLowerCase())
  expect(text).not.toContain("View Full Expense Summary") // no buttons in the file
})

test("#380 Transportation Fare Routes: grouped rows, filters and pages on every tab; Add Route with From/To checklists, Motorcycle/Bajaj/Habal-habal, a preview and many routes in one save; no duplicates; Edit a row; Save Selected Routes for routes needing fares", async ({ page }) => {
  test.skip(true, "superseded by #405: From/To dropdowns, one row per From and To, and each fare edited on its own (covered by the #405 test)")
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture380.ts create (demo database)")
  test.setTimeout(400_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/transport-routes`)
  const tabs = page.getByRole("navigation", { name: "Fare route lists" })
  await expect(tabs.getByRole("link")).toHaveText([/Active Routes/, /Routes Needing Fare Information/, /Deactivated Routes/], { timeout: 90_000 })
  await expect(page.getByRole("button", { name: /Add Route/ }).or(page.getByRole("link", { name: /Add Route/ }))).toHaveCount(1) // one Add Route
  for (const f of ["From Location", "To Location", "Transport Type"]) await expect(page.getByRole("combobox", { name: f })).toBeVisible()
  await expect(page.getByLabel("Search routes")).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Pages" })).toContainText(/Showing 1–\d+ of \d+ routes/)
  await shot(page, "380-a-active-routes")

  // Add Route: two From × one To, two ride types — previewed, saved at once
  await page.getByRole("link", { name: /Add Route/ }).click()
  const form = page.getByRole("form", { name: "Transportation Route" })
  await expect(form).toBeVisible({ timeout: 60_000 })
  const types = form.getByRole("group", { name: "Transport Types" })
  await expect(types.locator("label")).toHaveText(["Motorcycle", "Bajaj", "Habal-habal"]) // no Tricycle
  const tick = async (list: string, name: string) => { const l = form.getByRole("group", { name: list }); await l.getByLabel(`Search ${list}`).fill(name); await l.getByRole("checkbox", { name, exact: true }).check(); await l.getByLabel(`Search ${list}`).fill("") }
  await tick("From Locations", "E2E 380 Lookout")
  await tick("From Locations", "E2E 380 Spring")
  await tick("To Locations", "Naawan Town Hall")
  await types.getByRole("checkbox", { name: "Motorcycle" }).check()
  await types.getByRole("checkbox", { name: "Bajaj" }).check()
  await form.locator("#fare").fill("77.77")
  const preview = form.getByRole("region", { name: "Preview" })
  await expect(preview).toContainText("Preview: 2 routes will be created")
  await expect(preview).toContainText("E2E 380 Lookout → Naawan Town Hall")
  await expect(preview).toContainText(/~\d+\.\d km · ~\d+ min/)
  await shot(page, "380-b-add-route-preview", true)
  await form.getByRole("button", { name: "Save Routes" }).click()
  await expect(page.getByRole("status", { name: "Success notification" })).toContainText("4 fare routes saved", { timeout: 60_000 })
  await expect(page).toHaveURL(/\/admin\/transport-routes$/, { timeout: 60_000 })
  // One row for both ride types
  await page.getByLabel("Search routes").fill("E2E 380 Lookout")
  const row = page.getByRole("row", { name: "E2E 380 Lookout → Naawan Town Hall" })
  await expect(row).toBeVisible({ timeout: 60_000 })
  await expect(row.getByRole("list", { name: "Transport types" }).getByRole("listitem")).toHaveText(["Motorcycle", "Bajaj"])
  await expect(row).toContainText("₱77.77")
  await shot(page, "380-c-grouped-row")

  // The same routes again: shown as existing, not saved
  await page.goto(`${BASE}/admin/transport-routes/new`)
  await tick("From Locations", "E2E 380 Lookout")
  await tick("To Locations", "Naawan Town Hall")
  await types.getByRole("checkbox", { name: "Motorcycle" }).check()
  await form.locator("#fare").fill("10")
  await expect(preview).toContainText("Preview: 0 routes will be created")
  await expect(preview).toContainText("Motorcycle · exists")
  await form.getByRole("button", { name: "Save Routes" }).click()
  await expect(form.getByRole("alert")).toContainText("already exist")

  // Edit the row: Motorcycle only, a new fare (Bajaj is deactivated, not deleted)
  await page.goto(`${BASE}/admin/transport-routes?search=E2E%20380%20Lookout`)
  await row.getByRole("button", { name: /Actions for/ }).click({ timeout: 60_000 })
  await page.getByRole("menuitem", { name: "Edit" }).click()
  await expect(form).toBeVisible({ timeout: 60_000 })
  await types.getByRole("checkbox", { name: "Bajaj" }).uncheck()
  await form.locator("#fare").fill("88.88")
  await form.getByRole("button", { name: "Save Changes" }).click()
  await expect(page.getByRole("status", { name: "Success notification" })).toContainText("Fare route updated", { timeout: 60_000 })
  await page.getByLabel("Search routes").fill("E2E 380 Lookout")
  await expect(row.getByRole("list", { name: "Transport types" }).getByRole("listitem")).toHaveText(["Motorcycle"], { timeout: 60_000 })
  await expect(row).toContainText("₱88.88")

  // Routes Needing Fare Information: select, enter each fare and types, save them together
  await page.goto(`${BASE}/admin/transport-routes?tab=missing&search=E2E%20380`)
  const table = page.getByRole("table", { name: "Routes needing fare information" })
  await expect(table).toBeVisible({ timeout: 60_000 })
  await expect(table.getByRole("button", { name: "Set Fare" })).toHaveCount(0)
  const r1 = table.getByRole("row", { name: "E2E 380 Lookout → E2E 380 Spring" })
  const r2 = table.getByRole("row", { name: "E2E 380 Spring → E2E 380 Lookout" })
  await table.getByRole("checkbox", { name: "Select all routes" }).check()
  await expect(page.getByRole("status", { name: "Selected routes" })).toHaveText(/2 routes selected/)
  await r1.getByLabel(/Fare for/).fill("77.77")
  await r2.getByLabel(/Fare for/).fill("88.88")
  await r2.getByLabel(/^Transport types for/).click()
  await r2.getByRole("option", { name: "Habal-habal" }).click()
  await page.keyboard.press("Escape")
  await r2.getByRole("switch", { name: /Both ways/ }).click()
  await shot(page, "380-d-missing-fares-bulk")
  await page.getByRole("button", { name: "Save Selected Routes" }).click()
  await expect(page.getByRole("status", { name: "Success notification" })).toContainText("2 routes saved and moved to Active Routes", { timeout: 60_000 })
  await expect(table.getByRole("row", { name: /E2E 380/ })).toHaveCount(0, { timeout: 60_000 })
  await page.goto(`${BASE}/admin/transport-routes?search=E2E%20380%20Spring`)
  await expect(page.getByRole("row", { name: "E2E 380 Spring → E2E 380 Lookout" })).toContainText("₱88.88", { timeout: 60_000 })
  await expect(page.getByRole("row", { name: "E2E 380 Spring → E2E 380 Lookout" })).toContainText("One way")
  await shot(page, "380-e-saved-to-active")
})

test("#385 System Configuration forms: a searchable list of common names (already-registered ones left out) with Others (Please Specify), no duplicates; success and error notifications after actions across the Admin and Manager portals", async ({ page }) => {
  test.setTimeout(300_000)
  await adminLogin(page)
  await page.goto(`${BASE}/admin/settings/amenities`)
  const main = page.getByRole("main")
  await main.getByRole("button", { name: "Add Amenity" }).click({ timeout: 90_000 })
  const dialog = page.getByRole("dialog")
  const box = dialog.getByRole("combobox", { name: "Amenity" })
  await box.click()
  const list = dialog.getByRole("listbox")
  await expect(list.getByRole("option", { name: "Others (Please Specify)" })).toBeVisible()
  const existing = (await main.getByRole("row").allInnerTexts()).map((t) => t.split("\t")[0].split("\n")[0].trim().toLowerCase())
  for (const o of (await list.getByRole("option").allInnerTexts()).map((t) => t.trim().toLowerCase())) expect(existing).not.toContain(o) // no duplicates offered
  await box.fill("room")
  for (const o of await list.getByRole("option").allInnerTexts()) expect(o.toLowerCase()).toContain("room") // the list narrows as you type
  await page.waitForTimeout(200)
  await shot(page, "385-a-searchable-amenities")
  // Others (Please Specify): a custom name; a duplicate is refused with an error notification
  await box.fill("")
  await list.getByRole("option", { name: "Others (Please Specify)" }).click()
  await dialog.getByLabel("Please specify").fill("Parking")
  await dialog.getByRole("button", { name: "Save" }).click()
  const err = dialog.getByRole("alert").or(page.getByRole("alert", { name: "Error notification" }))
  await expect(err.first()).toContainText("already exists", { timeout: 60_000 })
  await dialog.getByLabel("Please specify").fill("Hammock Area (E2E 385)")
  await dialog.getByRole("button", { name: "Save" }).click()
  const ok = page.getByRole("status", { name: "Success notification" })
  await expect(ok).toContainText("successfully", { timeout: 60_000 })
  await shot(page, "385-b-success-notification")
  // Deactivate asks first, then a notification
  const row = main.getByRole("row").filter({ hasText: "Hammock Area (E2E 385)" })
  await row.getByRole("button", { name: /Deactivate/ }).click()
  await expect(page.getByRole("dialog").getByRole("button", { name: "Deactivate" })).toBeVisible()
  await page.getByRole("dialog").getByRole("button", { name: "Deactivate" }).click()
  await expect(page.getByRole("status", { name: "Success notification" }).filter({ hasText: "Status updated" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "385-c-deactivated-notification")
  // The same notification elsewhere: Transportation Fare Routes (Deactivate a route, then reactivate it)
  await page.goto(`${BASE}/admin/transport-routes`)
  const first = page.getByRole("table").getByRole("row").nth(1)
  await first.getByRole("button", { name: /Actions for/ }).click({ timeout: 90_000 })
  await page.getByRole("menuitem", { name: /^Deactivate/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Deactivate" }).click()
  await expect(page.getByRole("status", { name: "Success notification" })).toContainText("fare deactivated", { timeout: 60_000 })
  await page.goto(`${BASE}/admin/transport-routes?tab=deactivated`)
  const back = page.getByRole("table").getByRole("row").nth(1)
  await back.getByRole("button", { name: /Actions for/ }).click({ timeout: 90_000 })
  await page.getByRole("menuitem", { name: /^Reactivate/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Reactivate" }).click()
  await expect(page.getByRole("status", { name: "Success notification" })).toContainText("fare reactivated", { timeout: 60_000 })
  await shot(page, "385-d-notification-elsewhere")
})

test("#393 seeded Travel Guides and Transportation Fare Routes: every spot has a guide and every leg a fare in the system's ride types, shown in Admin, the public Travel Guide and the itinerary's transportation expenses", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "runs against the demo database after `pnpm demo:seed:routes` and `pnpm demo:seed:guides`")
  test.setTimeout(400_000)
  const { Client } = await import("pg")
  const { readFileSync } = await import("node:fs")
  const env = Object.fromEntries(readFileSync(".env.staging", "utf8").split("\n").map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*)$/)).filter(Boolean).map((m) => [m![1], m![2].replace(/^"(.*)"$/, "$1")]))
  const db = new Client({ connectionString: env.DEMO_DIRECT_URL ?? env.DATABASE_URL })
  await db.connect()
  const one = async (sql: string) => (await db.query(sql)).rows[0]
  // The data: a guide for every published spot, each step on an active fare route; every pair of spots has a fare
  const cover = await one(`select
    (select count(*) from "TouristSpot" s where s.status = 'PUBLISHED' and s.slug <> 'naawan-bus-terminal' and not exists (select 1 from "SpotTravelGuide" g where g."spotId" = s.id and g."isActive")) no_guide,
    (select count(*) from "SpotTravelGuideStep" st left join "TransportRoute" r on r.id = st."fareRouteId" where r.id is null or not r."isActive" or st."transportType" not in ('MOTORCYCLE','BAJAJ','HABAL_HABAL')) bad_steps,
    (with p as (select id from "TouristSpot" where status = 'PUBLISHED') select count(*) from p a join p b on a.id < b.id where not exists (select 1 from "TransportRoute" r where r."isActive" and r."transportType" in ('MOTORCYCLE','BAJAJ','HABAL_HABAL') and ((r."fromSpotId" = a.id and r."toSpotId" = b.id) or (r."fromSpotId" = b.id and r."toSpotId" = a.id)))) no_fare`)
  expect(cover).toEqual({ no_guide: "0", bad_steps: "0", no_fare: "0" })
  const joehanz = await one(`select s.slug, r.fare, case r."transportType" when 'BAJAJ' then 'Bajaj' else 'Motorcycle' end label, case r."transportType" when 'BAJAJ' then 'Bajaj' else 'motorcycle' end word from "TouristSpot" s join "SpotTravelGuide" g on g."spotId" = s.id join "SpotTravelGuideStep" st on st."guideId" = g.id join "TransportRoute" r on r.id = st."fareRouteId" where s.name = 'Joehanz Swimming Pool'`)
  await db.end()

  // Admin → Transportation Fare Routes: Motorcycle, Bajaj and Habal-habal rows with estimated fares
  await adminLogin(page)
  await page.goto(`${BASE}/admin/transport-routes?search=Joehanz`)
  const table = page.getByRole("table", { name: "Active routes" })
  await expect(table).toBeVisible({ timeout: 90_000 })
  const types = await table.getByRole("list", { name: "Transport types and fares" }).allInnerTexts()
  expect(types.join(" ")).toMatch(/Motorcycle/)
  expect(types.join(" ")).toMatch(/Habal-habal/)
  await expect(table.getByText("Estimated")).toHaveCount(0) // #405: no badge in the table
  await shot(page, "393-a-admin-fare-routes")
  // Admin → Travel Guide: every guide is active
  await page.goto(`${BASE}/admin/travel-guides`)
  const guides = page.getByRole("table").first()
  await expect(guides).toBeVisible({ timeout: 90_000 })
  await expect(guides.getByText("Needs Review")).toHaveCount(0)
  await shot(page, "393-b-admin-travel-guides")

  // Public Travel Guide: the motorcycle ride with its registered fare
  await page.goto(`${BASE}/destinations/${joehanz.slug}`)
  const guide = page.getByRole("region", { name: "Travel Guide" })
  await expect(guide).toContainText(`take a ${joehanz.word}`, { timeout: 90_000 })
  await expect(guide).toContainText(`${joehanz.label}: ₱${Number(joehanz.fare).toFixed(2)} (Registered Fare)`)
  await expect(guide).not.toContainText(/tricycle/i)
  await guide.scrollIntoViewIfNeeded()
  await shot(page, "393-c-public-travel-guide")

  // Itinerary: town, coastal and upland spots — every leg priced, transportation in the expenses
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Joehanz Swimming Pool", "Naawan Boulevard", "Kanapulan Falls"])
  await fillPanels(page)
  await openRides(page)
  const main = page.getByRole("main")
  await expect(main.getByText("Fare Not Available")).toHaveCount(0)
  await expect(main.getByText(/No registered transportation fare/)).toHaveCount(0)
  expect(await main.innerText()).not.toMatch(/tricycle/i)
  const cost = Number((await page.getByLabel("Cost categories").locator("div", { hasText: "Transportation" }).locator("dd").innerText()).replace(/[^\d.]/g, ""))
  expect(cost).toBeGreaterThan(0)
  // The first leg (terminal → Joehanz) is the Travel Guide's ride at the same fare
  await expect(main.getByText(new RegExp(`${joehanz.label}.*₱${Number(joehanz.fare).toFixed(2)}`)).first()).toBeVisible()
  await shot(page, "393-d-itinerary-rides")
  await page.getByRole("button", { name: "View Full Expense Summary" }).click()
  const sum = page.getByRole("dialog")
  await expect(sum).toContainText("Transportation")
  await expect(sum).not.toContainText(/tricycle|Fare Not Available/i)
  await page.waitForTimeout(600) // the dialog's opening animation
  await shot(page, "393-e-expense-summary")
})

test("#401 Transport Fare Routes: one Back to Transport Fare Routes button above the title on Edit and Add, and it works", async ({ page }) => {
  test.setTimeout(240_000)
  await adminLogin(page)
  const main = page.getByRole("main")
  const back = main.getByRole("link", { name: "Back to Transport Fare Routes" })
  const check = async () => {
    await expect(main.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 90_000 })
    await expect(back).toHaveCount(1)
    const [b, h] = await Promise.all([back.boundingBox(), main.getByRole("heading", { level: 1 }).boundingBox()])
    expect(h!.y - (b!.y + b!.height)).toBeGreaterThanOrEqual(12) // above the title, with space between
  }
  await page.goto(`${BASE}/admin/transport-routes`)
  await page.getByRole("table").getByRole("row").nth(1).getByRole("button", { name: /Actions for/ }).click({ timeout: 90_000 })
  await page.getByRole("menuitem", { name: "Edit" }).click()
  await page.waitForURL(/transport-routes\/.+\/edit/, { timeout: 90_000 })
  await check()
  await shot(page, "401-a-edit-one-back-button")
  await back.click()
  await page.waitForURL(/\/admin\/transport-routes$/, { timeout: 90_000 })
  await page.goto(`${BASE}/admin/transport-routes/new`)
  await check()
  await shot(page, "401-b-add-one-back-button")
})

test("#402 System Configuration Add: all three forms save with a confirmation; a roomy pop-up with no scrollbar of its own, the whole list visible, and a list that stays open while scrolling", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "adds inactive entries; run tests/e2e/support/cleanup402.ts afterwards")
  test.setTimeout(400_000)
  const problems: string[] = []
  page.on("console", (m) => { if (m.type() === "error" || /Missing `Description`/.test(m.text())) problems.push(m.text()) })
  page.on("pageerror", (e) => problems.push(e.message))
  await adminLogin(page)
  const main = page.getByRole("main")
  const dialog = page.getByRole("dialog")
  const list = dialog.getByRole("listbox")
  for (const [path, singular, plural, name] of [
    ["categories", "Category", "categories", "Ridge Test (E2E 402)"],
    ["amenities", "Amenity", "amenities", "Locker Test (E2E 402)"],
    ["dining-tags", "Dining Tag", "dining tags", "Kinilaw Test (E2E 402)"],
  ]) {
    await page.goto(`${BASE}/admin/settings/${path}`)
    const add = main.getByRole("button", { name: `Add ${singular}` }).first()
    await add.click({ timeout: 90_000 })
    const box = dialog.getByRole("combobox", { name: singular })
    await expect(box).toHaveAttribute("placeholder", `Search ${plural}...`)
    await page.waitForTimeout(400) // opening animation
    await expect(list).toHaveCount(0) // opens only when asked
    await shot(page, `402-${path}-a-form`)
    await box.click()
    // The whole list is on screen, and the pop-up has no scrollbar
    const fits = async () => {
      const r = (await list.boundingBox())!, v = page.viewportSize()!
      expect(r.y).toBeGreaterThanOrEqual(0)
      expect(r.y + r.height).toBeLessThanOrEqual(v.height)
      expect(await dialog.evaluate((e) => getComputedStyle(e).overflowY)).toBe("visible")
      // Nothing cuts it off: what's painted at its bottom edge is the list
      expect(await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('[role="listbox"]'), [r.x + r.width / 2, r.y + r.height - 6])).toBe(true)
    }
    await fits()
    await shot(page, `402-${path}-b-list`)
    // Scrolling or pressing the list's edge keeps it open; the last option can be reached
    const r = (await list.boundingBox())!
    await page.mouse.move(r.x + r.width / 2, r.y + 40)
    await page.mouse.wheel(0, 3000)
    await expect(list.getByRole("option", { name: "Others (Please Specify)" })).toBeInViewport()
    await page.mouse.click(r.x + r.width - 3, r.y + r.height / 2)
    await expect(list).toBeVisible()
    // The arrow closes and opens it; Escape closes the list, not the pop-up
    const arrow = dialog.getByRole("button", { name: `Show ${singular} list` })
    await arrow.click()
    await expect(list).toHaveCount(0)
    await arrow.click()
    await expect(list).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(list).toHaveCount(0)
    await expect(dialog).toBeVisible()
    if (path === "categories") {
      // Small screens: the list still fits
      for (const size of [{ width: 390, height: 700 }, { width: 1024, height: 500 }]) {
        await page.setViewportSize(size)
        await arrow.click()
        await page.waitForTimeout(200)
        await fits()
        await shot(page, `402-list-${size.width}x${size.height}`)
        await page.keyboard.press("Escape")
      }
      await page.setViewportSize({ width: 1440, height: 900 })
    }
    // A listed name fills in; then a custom one is saved (inactive, so it's never offered to visitors)
    await arrow.click()
    const preset = (await list.getByRole("option").first().innerText()).trim()
    await list.getByRole("option").first().click()
    await expect(box).toHaveValue(preset)
    await box.click()
    await list.getByRole("option", { name: "Others (Please Specify)" }).click()
    await dialog.getByLabel("Please specify").fill(name)
    await dialog.getByLabel("Active").uncheck()
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(page.getByRole("status", { name: "Success notification" })).toContainText(`${singular} added successfully.`, { timeout: 60_000 })
    await expect(dialog).toHaveCount(0)
    await expect(main.getByRole("row").filter({ hasText: name })).toContainText("Inactive", { timeout: 60_000 })
    await shot(page, `402-${path}-c-saved`)
    // The same name again is refused
    await add.click()
    await box.click()
    await list.getByRole("option", { name: "Others (Please Specify)" }).click()
    await dialog.getByLabel("Please specify").fill(name.toUpperCase())
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(dialog.getByRole("alert")).toContainText("already exists")
    await dialog.getByRole("button", { name: "Cancel" }).click()
    // Edit uses the same layout
    await main.getByRole("button", { name: `Edit ${name}` }).click()
    await expect(dialog.getByLabel(`${singular} Name`)).toBeFocused()
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(page.getByRole("status", { name: "Success notification" }).last()).toContainText(`${singular} updated successfully.`, { timeout: 60_000 })
  }
  expect(problems).toEqual([])
})

test("#403 notifications: upper right below the navigation bar, covering no buttons, gone in 3–5 seconds, on desktop and phone; dismissing one keeps an open form open", async ({ page, context }) => {
  test.skip(!process.env.E2E_DEMO, "adds inactive entries; run tests/e2e/support/cleanup402.ts afterwards")
  test.setTimeout(300_000)
  await adminLogin(page)
  const main = page.getByRole("main")
  const dialog = page.getByRole("dialog")
  const ok = page.getByRole("status", { name: "Success notification" })
  const addCustom = async (p: Page, name: string) => {
    const d = p.getByRole("dialog")
    await d.getByRole("combobox", { name: "Category" }).click()
    await d.getByRole("option", { name: "Others (Please Specify)" }).click()
    await d.getByLabel("Please specify").fill(name)
    await d.getByLabel("Active").uncheck()
  }
  const below = async (toastBox: { x: number; y: number; width: number; height: number }) => {
    const bar = (await page.locator("[data-app-header]").boundingBox())!
    expect(toastBox.y - (bar.y + bar.height)).toBeGreaterThanOrEqual(8)
    expect(page.viewportSize()!.width - (toastBox.x + toastBox.width)).toBeLessThanOrEqual(48) // at the right
  }
  for (const [n, size] of [{ width: 1440, height: 900 }, { width: 390, height: 800 }].entries()) {
    await page.setViewportSize(size)
    await page.goto(`${BASE}/admin/settings/categories`)
    const add = main.getByRole("button", { name: "Add Category" }).first()
    await add.click({ timeout: 90_000 })
    await addCustom(page, `Ridge Toast ${n} (E2E 403)`)
    await dialog.getByRole("button", { name: "Save" }).click()
    await expect(ok).toBeVisible({ timeout: 60_000 })
    const shown = Date.now()
    await page.waitForTimeout(700) // the content has moved down
    const t = (await ok.boundingBox())!
    await below(t)
    const covered = await page.evaluate((b) => [...document.querySelectorAll("main a, main button, main input, main select, main h1")].filter((e) => {
      const r = e.getBoundingClientRect()
      return r.width > 0 && r.left < b.x + b.width && r.right > b.x && r.top < b.y + b.height && r.bottom > b.y
    }).map((e) => e.textContent), t)
    expect(covered).toEqual([])
    await page.screenshot({ path: `${OUT}/403-${size.width}-below-navigation.png` })
    await expect(ok).toHaveCount(0, { timeout: 5_000 })
    expect(Date.now() - shown).toBeGreaterThan(3_000)
    expect(Date.now() - shown).toBeLessThan(5_000)
    expect(await page.evaluate(() => document.documentElement.style.getPropertyValue("--toast-space"))).toBe("") // the content is back
  }
  // An error from the server (the name was just added in another tab): same place and size, over the open form
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(`${BASE}/admin/settings/categories`)
  await main.getByRole("button", { name: "Add Category" }).first().click({ timeout: 90_000 })
  await addCustom(page, "Ridge Toast 2 (E2E 403)")
  const other = await context.newPage()
  await other.goto(`${BASE}/admin/settings/categories`)
  await other.getByRole("main").getByRole("button", { name: "Add Category" }).first().click({ timeout: 90_000 })
  await addCustom(other, "Ridge Toast 2 (E2E 403)")
  await other.getByRole("dialog").getByRole("button", { name: "Save" }).click()
  await expect(other.getByRole("status", { name: "Success notification" })).toBeVisible({ timeout: 60_000 })
  await other.close()
  await dialog.getByRole("button", { name: "Save" }).click()
  const err = page.getByRole("alert", { name: "Error notification" })
  await expect(err).toContainText("already exists", { timeout: 60_000 })
  await page.waitForTimeout(300)
  await below((await err.boundingBox())!)
  await page.screenshot({ path: `${OUT}/403-error-over-form.png` })
  await err.getByRole("button", { name: "Dismiss notification" }).click()
  await expect(err).toHaveCount(0)
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel("Please specify")).toHaveValue("Ridge Toast 2 (E2E 403)")
})

test("#405 Transportation Routes: From/To dropdowns that close and keep the selection; one row per From and To with each fare edited or deactivated on its own; no Estimated badge or Tricycle; compact pagination everywhere; nothing scrolls sideways; other records unchanged", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture405.ts create (demo database)")
  test.setTimeout(560_000)
  const { Client } = await import("pg")
  const { readFileSync } = await import("node:fs")
  const url = readFileSync(".env.staging", "utf8").match(/^\s*DATABASE_URL\s*=\s*"?([^"\n]+)"?/m)![1]
  const query = async (sql: string) => { const db = new Client({ connectionString: url }); await db.connect(); try { return (await db.query(sql)).rows } finally { await db.end() } }
  // Every fare route not on the test's own spots, and every travel guide step
  const snapshot = () => query(`select
    (select md5(string_agg(r.id || r."transportType" || r.fare || r."isBidirectional" || r."isActive", ',' order by r.id)) from "TransportRoute" r join "TouristSpot" f on f.id = r."fromSpotId" where f.name not like 'E2E 405 %') routes,
    (select md5(string_agg(to_jsonb(s)::text, ',' order by s.id)) from "SpotTravelGuideStep" s) steps`)
  const mine = () => query(`select f.name || ' > ' || t.name || ': ' || r."transportType" || ' ' || r.fare || case when r."isActive" then '' else ' off' end || case when r."isBidirectional" then '' else ' one-way' end x from "TransportRoute" r join "TouristSpot" f on f.id = r."fromSpotId" join "TouristSpot" t on t.id = r."toSpotId" where f.name like 'E2E 405 %'`).then((l) => l.map((r) => r.x.replaceAll("E2E 405 ", "")).sort())
  const before = await snapshot()
  // The development-only buttons (React Query, Next.js) aren't on the live site
  await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => { const st = document.createElement("style"); st.textContent = ".tsqd-parent-container, nextjs-portal { display: none !important }"; document.head.append(st) }))
  // Nothing scrolls sideways: not the page, and nothing inside it
  const noSideScroll = async (where: string) => {
    const wide = await page.evaluate(() => [document.documentElement, ...document.querySelectorAll("main, main *")]
      .filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && (e === document.documentElement || ["auto", "scroll"].includes(getComputedStyle(e).overflowX)))
      .map((e) => `${e.tagName}.${e.className} ${e.scrollWidth}>${e.clientWidth}`))
    expect(wide, where).toEqual([])
    // Nothing in a table cell runs into the next one
    const over = await page.evaluate(() => [...document.querySelectorAll("main td")].flatMap((td) => { const c = td.getBoundingClientRect(); return [...td.querySelectorAll("li, span, button, input, a")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && (r.right > c.right + 1 || r.left < c.left - 1) }).map((e) => `${td.textContent} / ${e.textContent}`) }))
    expect(over, where).toEqual([])
  }
  const pages = page.getByRole("navigation", { name: "Pages" })
  const numbers = async () => (await pages.getByRole("listitem").allInnerTexts()).map((t) => t.trim())
  const notice = page.getByRole("status", { name: "Success notification" })

  await adminLogin(page)
  await page.goto(`${BASE}/admin/transport-routes`)
  const table = page.getByRole("table", { name: "Active routes" })
  await expect(table).toBeVisible({ timeout: 90_000 })

  // Compact pagination: first, middle and last page
  const last = (await numbers()).at(-2)!
  expect(Number(last)).toBeGreaterThan(8)
  expect(await numbers()).toEqual(["Previous", "1", "2", "3", "…", last, "Next"])
  await shot(page, "405-a-routes-page-1", true)
  await pages.getByRole("link", { name: "Page 3" }).click()
  await expect(pages.locator('[aria-current="page"]')).toHaveText("3", { timeout: 60_000 })
  expect(await numbers()).toEqual(["Previous", "1", "2", "3", "4", "…", last, "Next"])
  await page.goto(`${BASE}/admin/transport-routes?page=10`)
  await expect(pages.locator('[aria-current="page"]')).toHaveText("10", { timeout: 60_000 })
  expect(await numbers()).toEqual(["Previous", "1", "…", "9", "10", "11", "…", last, "Next"])
  await pages.scrollIntoViewIfNeeded()
  await shot(page, "405-b-pagination-middle")
  await page.goto(`${BASE}/admin/transport-routes?page=9999`) // past the end shows the last page
  await expect(pages.locator('[aria-current="page"]')).toHaveText(last, { timeout: 60_000 })
  await expect(table.getByRole("row").nth(1)).toBeVisible()

  // Every page: each From → To once, no Estimated badge and no Tricycle
  const seen: string[] = []
  for (let n = 1; n <= Number(last); n++) {
    await page.goto(`${BASE}/admin/transport-routes?page=${n}`)
    await expect(pages.locator('[aria-current="page"]')).toHaveText(String(n), { timeout: 60_000 })
    seen.push(...(await table.locator("tbody tr").evaluateAll((l) => l.map((e) => e.getAttribute("aria-label")!))))
    expect(await table.innerText()).not.toMatch(/Estimated|Tricycle/)
  }
  expect(new Set(seen).size).toBe(seen.length)
  await expect(pages).toContainText(`of ${seen.length} routes`)
  await expect(page.getByRole("combobox", { name: "Transport Type" }).locator("option")).toHaveText(["All Transport Types", "Motorcycle", "Bajaj", "Habal-habal", "Walking"])

  // Fits at every screen width
  for (const [w, h] of [[1440, 900], [1280, 800], [1024, 768], [768, 1024], [390, 844]]) {
    await page.setViewportSize({ width: w, height: h })
    for (const q of ["?page=10", "?tab=missing&search=E2E%20405", "?tab=deactivated"]) {
      await page.goto(`${BASE}/admin/transport-routes${q}`)
      await expect(page.getByRole("navigation", { name: "Fare route lists" })).toBeVisible({ timeout: 60_000 })
      await noSideScroll(`${w}px ${q}`)
      if (q === "?page=10" && [1024, 390].includes(w)) { if (w === 390) await table.scrollIntoViewIfNeeded(); await shot(page, `405-c-routes-${w}px`, w === 1024) }
      if (w === 390 && q === "?page=10") { await pages.scrollIntoViewIfNeeded(); await shot(page, "405-c-routes-390px-pagination") }
      if (w === 390 && q.includes("missing")) { await page.getByRole("button", { name: "Save Selected Routes" }).scrollIntoViewIfNeeded(); await shot(page, "405-c-missing-390px") }
    }
    await page.goto(`${BASE}/admin/transport-routes/new`)
    await expect(page.getByRole("form", { name: "Transportation Route" })).toBeVisible({ timeout: 60_000 })
    await noSideScroll(`${w}px Add Route`)
  }
  await page.setViewportSize({ width: 1280, height: 800 })

  // Add Route: the dropdowns open, search, keep several choices and close
  await page.goto(`${BASE}/admin/transport-routes/new`)
  const form = page.getByRole("form", { name: "Transportation Route" })
  const from = form.getByRole("group", { name: "From Locations" }), to = form.getByRole("group", { name: "To Locations" })
  const trigger = (g: typeof from) => g.getByRole("button", { name: /Locations: \d+ selected/ })
  await expect(trigger(from)).toHaveAttribute("aria-expanded", "false", { timeout: 60_000 })
  await expect(form.getByPlaceholder("Search locations…")).toHaveCount(0)
  await shot(page, "405-d-add-route-closed")
  await trigger(from).click()
  await from.getByLabel("Search From Locations").fill("E2E 405")
  await expect(from.getByRole("checkbox")).toHaveCount(4)
  await from.getByRole("checkbox", { name: "E2E 405 Lookout" }).check()
  await from.getByRole("checkbox", { name: "E2E 405 Spring" }).check()
  await from.getByLabel("Search From Locations").press("Enter") // doesn't submit the form
  await expect(form.getByRole("alert")).toHaveCount(0)
  await shot(page, "405-e-add-route-open")
  await page.keyboard.press("Escape")
  await expect(trigger(from)).toHaveAttribute("aria-expanded", "false")
  await expect(trigger(from)).toBeFocused()
  await expect(trigger(from)).toContainText("2 selected")
  await expect(trigger(from)).toContainText("E2E 405 Lookout, E2E 405 Spring")
  await trigger(from).click() // opened again: still ticked, and the search is cleared
  await expect(from.getByLabel("Search From Locations")).toHaveValue("")
  await expect(from.getByRole("checkbox", { name: "E2E 405 Spring" })).toBeChecked()
  await trigger(from).click()
  await expect(trigger(from)).toHaveAttribute("aria-expanded", "false")
  await trigger(to).click()
  await to.getByLabel("Search To Locations").fill("E2E 405 Ridge")
  await to.getByRole("checkbox", { name: "E2E 405 Ridge" }).check()
  await page.getByRole("heading", { level: 1 }).click() // outside closes it
  await expect(trigger(to)).toHaveAttribute("aria-expanded", "false")
  await expect(trigger(to)).toContainText("1 selected")
  await form.getByRole("checkbox", { name: "Motorcycle" }).check()
  await form.getByRole("checkbox", { name: "Bajaj" }).check()
  await form.locator("#fare").fill("45")
  await expect(form.getByRole("region", { name: "Preview" })).toContainText("Preview: 2 routes will be created")
  await shot(page, "405-f-add-route-filled", true)
  await form.getByRole("button", { name: "Save Routes" }).click()
  await expect(notice).toContainText("4 fare routes saved", { timeout: 60_000 })
  await page.waitForURL(/\/admin\/transport-routes$/, { timeout: 60_000 })

  // One row with each ride type's own fare; the way back is its own row; Tricycle is hidden
  const mineUrl = `${BASE}/admin/transport-routes?search=E2E%20405`
  const row = table.getByRole("row", { name: "E2E 405 Lookout → E2E 405 Spring" })
  const pills = row.getByRole("list", { name: "Transport types and fares" }).getByRole("listitem")
  await page.goto(mineUrl)
  await expect(pills).toHaveText(["Motorcycle – ₱35", "Bajaj – ₱30"], { timeout: 60_000 })
  await expect(table.getByRole("row", { name: "E2E 405 Spring → E2E 405 Lookout" }).getByRole("listitem")).toHaveText(["Habal-habal – ₱40"])
  await shot(page, "405-g-grouped-row")

  // Edit one fare: the others stay as they are
  const menu = async (name: string) => { await row.getByRole("button", { name: /Actions for/ }).click({ timeout: 60_000 }); if (name === "Deactivate Bajaj") { await page.waitForTimeout(400); await shot(page, "405-i-row-actions") }; await page.getByRole("menuitem", { name, exact: true }).click() }
  await menu("Edit Fares")
  await expect(form).toBeVisible({ timeout: 60_000 })
  await expect(form.getByRole("group", { name: "Habal-habal" })).toContainText("Already registered as E2E 405 Spring → E2E 405 Lookout")
  await expect(form).not.toContainText("Tricycle")
  await form.getByLabel("Motorcycle fare").fill("38.5")
  await shot(page, "405-h-edit-fares")
  await form.getByRole("button", { name: "Save Changes" }).click()
  await expect(notice).toContainText("Fare route updated", { timeout: 60_000 })
  await page.waitForURL(/\/admin\/transport-routes$/, { timeout: 60_000 })
  await page.goto(mineUrl)
  await expect(pills).toHaveText(["Motorcycle – ₱38.50", "Bajaj – ₱30"], { timeout: 60_000 })

  // Deactivate one fare: only that one leaves the row, and it can come back
  await menu("Deactivate Bajaj")
  await expect(page.getByRole("dialog")).toContainText("Deactivate the Bajaj fare?")
  await page.getByRole("dialog").getByRole("button", { name: "Deactivate" }).click()
  await expect(notice).toContainText("Bajaj fare deactivated", { timeout: 60_000 })
  await expect(pills).toHaveText(["Motorcycle – ₱38.50"], { timeout: 60_000 })
  await shot(page, "405-j-one-fare-deactivated")
  const base = ["Lookout > Ridge: BAJAJ 45", "Lookout > Ridge: MOTORCYCLE 45", "Spring > Ridge: BAJAJ 45", "Spring > Ridge: MOTORCYCLE 45", "Spring > Lookout: HABAL_HABAL 40", "Lookout > Spring: MOTORCYCLE 38.5", "Lookout > Spring: TRICYCLE 20", "Cove > Lookout: TRICYCLE 20 one-way", "Ridge > Cove: MOTORCYCLE 15 off"]
  expect(await mine()).toEqual([...base, "Lookout > Spring: BAJAJ 30 off"].sort()) // the Tricycle records are untouched
  await page.goto(`${BASE}/admin/transport-routes?tab=deactivated&search=E2E%20405`)
  await page.getByRole("button", { name: "Actions for E2E 405 Lookout → E2E 405 Spring" }).click({ timeout: 60_000 })
  await page.getByRole("menuitem", { name: "Reactivate Bajaj" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Reactivate" }).click()
  await expect(notice).toContainText("Bajaj fare reactivated", { timeout: 60_000 })
  await expect.poll(mine).toEqual([...base, "Lookout > Spring: BAJAJ 30"].sort())

  // Needing fares: a leg with only a Tricycle fare (which itineraries don't use) is listed, and can be saved
  await page.goto(`${BASE}/admin/transport-routes?tab=missing&search=E2E%20405`)
  const need = page.getByRole("table", { name: "Routes needing fare information" }).getByRole("row", { name: "E2E 405 Cove → E2E 405 Lookout" })
  await need.getByLabel(/Fare for/).fill("55", { timeout: 60_000 })
  await need.getByRole("button", { expanded: false }).last().click()
  await need.getByRole("option", { name: "Habal-habal" }).click()
  await page.keyboard.press("Escape")
  await shot(page, "405-k-needing-fares")
  await page.getByRole("button", { name: "Save Selected Routes" }).click()
  await expect(notice).toContainText("1 route saved and moved to Active Routes", { timeout: 60_000 })
  expect(await mine()).toContain("Cove > Lookout: HABAL_HABAL 55")

  // The same pagination in the other modules that have more than one page, none of them too wide
  const shown: string[] = []
  for (const m of ["audit-logs", "visitors", "destinations", "dining", "accommodations", "applications", "travel-guides", "tourism-feedback", "users"]) {
    await page.goto(`${BASE}/admin/${m}`, { timeout: 120_000 })
    await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible({ timeout: 90_000 })
    await noSideScroll(`1280px ${m}`)
    if (await pages.count()) {
      shown.push(m)
      await expect(pages).toContainText(/Showing 1–\d+ of [\d,]+/)
      expect((await numbers()).length).toBeLessThanOrEqual(9)
      expect((await numbers())[0]).toBe("Previous")
      // At the bottom of the page nothing covers Next
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
      await page.waitForTimeout(300)
      const n = (await pages.getByLabel("Next page").boundingBox())!
      for (const x of [n.x + 4, n.x + n.width - 4]) expect(await page.evaluate(([px, py]) => document.elementFromPoint(px, py)?.closest('[aria-label="Next page"]') != null, [x, n.y + n.height / 2]), m).toBe(true)
    }
    if (m === "destinations") { await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `405-m-${m}-fits`) }
    if (m === "audit-logs") { await shot(page, "405-l-audit-logs-pagination") }
  }
  console.log("modules with pages:", shown.join(", "))
  expect(shown).toContain("audit-logs")

  expect(await snapshot()).toEqual(before) // every other fare route and travel guide step is the same
})

test("#409 My Saved Itineraries: Back from a saved itinerary returns to My Saved Itineraries, with the list still there; a new plan still goes Back to Itinerary", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "saves one private itinerary, removed at the end (demo database)")
  test.setTimeout(400_000)
  const { Client } = await import("pg")
  const { readFileSync } = await import("node:fs")
  const url = readFileSync(".env.staging", "utf8").match(/^\s*DATABASE_URL\s*=\s*"?([^"\n]+)"?/m)![1]
  let key = ""
  try {
    // A new plan: Back goes to the Itinerary page (unchanged)
    await openPlanner(page, "Choose My Tourist Spots")
    await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park"])
    const dlg = page.getByRole("dialog")
    await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
    await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
    await dlg.getByRole("button", { name: /Finalize/ }).click()
    await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
    const hero = page.getByRole("region", { name: "Itinerary header" })
    await expect(hero.getByRole("button", { name: "Back to Itinerary" })).toBeVisible({ timeout: 90_000 })
    await hero.getByRole("button", { name: /Finalize Itinerary/ }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
    // Save it (private, not shared)
    await page.getByRole("button", { name: "Save Itinerary" }).first().click()
    const save = page.getByRole("dialog").filter({ hasText: "No account needed" })
    const title = `Back Test ${Date.now().toString(36)} (E2E 409)`
    await save.getByLabel("Itinerary title").fill(title)
    await expect(save.getByRole("checkbox", { name: /Share this itinerary/ })).not.toBeChecked()
    await save.getByRole("button", { name: "Save Itinerary" }).click()
    const done = page.getByRole("dialog").filter({ hasText: "Itinerary Saved" })
    await expect(done).toContainText("/itinerary?saved=", { timeout: 60_000 })
    key = (await done.innerText()).match(/\/itinerary\?saved=([\w-]+)/)![1]
    await done.getByRole("button", { name: "Close", exact: true }).first().click()

    // Itinerary → My Saved Itineraries → the saved itinerary → Back to My Saved Itineraries
    await page.goto(`${BASE}/itinerary`)
    await page.getByRole("link", { name: "My Saved Itineraries" }).click()
    await expect(page).toHaveURL(/\/itinerary\/saved$/, { timeout: 60_000 })
    const card = page.getByRole("listitem", { name: title })
    await expect(card).toBeVisible({ timeout: 60_000 })
    const count = await page.getByRole("list", { name: "Saved itineraries" }).getByRole("listitem").count()
    await card.getByRole("link", { name: title }).click()
    await expect(hero).toBeVisible({ timeout: 90_000 })
    const back = hero.getByRole("button", { name: "Back to My Saved Itineraries" })
    await expect(back).toBeVisible()
    await expect(hero.getByRole("button", { name: "Back to Itinerary" })).toHaveCount(0)
    await shot(page, "409-a-saved-itinerary-back-button")
    await back.click()
    await expect(page).toHaveURL(/\/itinerary\/saved$/, { timeout: 60_000 })
    await expect(page.getByRole("heading", { level: 1 })).toContainText("My Saved Itineraries")
    await expect(card).toBeVisible({ timeout: 60_000 })
    await expect(page.getByRole("list", { name: "Saved itineraries" }).getByRole("listitem")).toHaveCount(count) // the same list
    await shot(page, "409-b-back-on-my-saved-itineraries")

    // Opened from a link to the saved itinerary (e.g. after saving): Back also goes to My Saved Itineraries
    await page.goto(`${BASE}/itinerary?saved=${key}`)
    await hero.getByRole("button", { name: "Back to My Saved Itineraries" }).click({ timeout: 90_000 })
    await expect(page).toHaveURL(/\/itinerary\/saved$/, { timeout: 60_000 })
    // My Saved Itineraries itself still goes Back to Itinerary
    await page.getByRole("link", { name: "Back to Itinerary" }).click()
    await expect(page).toHaveURL(/\/itinerary$/, { timeout: 60_000 })
  } finally {
    if (key) { const db = new Client({ connectionString: url }); await db.connect(); await db.query(`delete from "Itinerary" where "shareToken" = $1 and name like '%(E2E 409)' and not "isPublic"`, [key]); await db.end() }
  }
})

test("#408 Ready-Made Itinerary: meal recommendations on by default, shown in the itinerary and not added to the total; Personalize This Trip can turn them off", async ({ page }) => {
  test.setTimeout(400_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await openPlanner(page, "Ready-Made Itinerary")
  const dlg = page.getByRole("dialog")
  await dlg.getByRole("button", { name: /Complete Tourism Circuit/i }).first().click({ timeout: 60_000 })
  await generateReady(page)
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero).toBeVisible({ timeout: 90_000 })
  const main = page.getByRole("main")
  const meals = main.locator('article[aria-label^="Breakfast:"], article[aria-label^="Lunch:"], article[aria-label^="Dinner:"]')
  // Dining recommendations right in the itinerary, without opening Personalize This Trip
  await expect(meals.first()).toBeVisible({ timeout: 60_000 })
  const names = await meals.evaluateAll((l) => l.map((e) => e.getAttribute("aria-label")))
  console.log("meals:", names.join(" | "))
  expect(names.some((n) => n!.startsWith("Lunch:"))).toBe(true)
  await meals.first().scrollIntoViewIfNeeded()
  await shot(page, "408-a-ready-made-with-meals")
  // Shown apart and not in the total: the total is the same as the sum of the counted categories
  const suggested = page.getByLabel("Suggested meals")
  await expect(suggested).toContainText("Not included in total")
  const peso = (t: string) => Number(t.replace(/[^\d.]/g, ""))
  expect(peso(await suggested.innerText())).toBeGreaterThan(0)
  const cats = page.getByLabel("Cost categories")
  const counted = (await cats.locator("dd").allInnerTexts()).map((t) => (t.trim() === "—" ? 0 : peso(t))).reduce((a, b) => a + b, 0)
  const grand = peso(await page.getByText("Grand Total (Estimated)").locator("xpath=..").innerText())
  expect(grand).toBeCloseTo(counted, 2)
  await suggested.scrollIntoViewIfNeeded()
  await shot(page, "408-b-meals-not-in-total")

  // Personalize This Trip: the toggle is on; turning it off removes the meals
  await hero.getByRole("button", { name: "Personalize This Trip" }).click()
  await throughDays(page)
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click({ timeout: 60_000 })
  const sw = dlg.getByRole("switch", { name: /Include Nearby Meal Recommendations/ })
  await expect(sw).toBeChecked()
  await shot(page, "408-c-personalize-toggle-on")
  await sw.click()
  await expect(sw).not.toBeChecked()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  await expect(meals).toHaveCount(0, { timeout: 60_000 })
  await expect(page.getByLabel("Suggested meals")).toHaveCount(0)
  await expect(peso(await page.getByText("Grand Total (Estimated)").locator("xpath=..").innerText())).toBeCloseTo(grand, 0)
  await shot(page, "408-d-meals-turned-off")
})

test("#407 itinerary start date: Philippine date and time; today only when there's still time (Day 1 starts now, nothing in the past); otherwise today is disabled with the message; the same check for Choose My Tourist Spots", async ({ page, context }) => {
  test.setTimeout(400_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const phDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(d)
  const today = phDate(new Date())
  const tomorrow = phDate(new Date(Date.parse(`${today}T12:00:00+08:00`) + 86_400_000))
  const MESSAGE = "There is not enough time to complete your itinerary today. Please select tomorrow or a later date."
  // The moment for the browser (date picker) and the server (Day 1's start and the check)
  const setNow = async (hhmm: string) => {
    const at = new Date(`${today}T${hhmm}:00+08:00`)
    await page.clock.setSystemTime(at)
    await context.addCookies([{ name: "e2e-now", value: at.toISOString(), url: BASE }])
  }
  const toMin = (t: string) => { const m = t.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/)!; return ((Number(m[1]) % 12) + (m[3] === "PM" ? 12 : 0)) * 60 + Number(m[2]) }
  const dlg = page.getByRole("dialog")
  const main = page.getByRole("main")
  const dayDate = (d: string) => new Date(`${d}T12:00:00+08:00`).toLocaleDateString("en-PH", { weekday: "short", month: "short", day: "numeric", timeZone: "Asia/Manila" })

  // 5:59 PM (the ticket's example): today can't be picked; the itinerary is for tomorrow
  await setNow("17:59")
  await openPlanner(page, "Ready-Made Itinerary")
  await dlg.getByRole("button", { name: /Complete Tourism Circuit — select theme/ }).click({ timeout: 60_000 })
  const date = dlg.getByLabel("Travel Date")
  await expect(date).toHaveAttribute("min", tomorrow, { timeout: 60_000 })
  await expect(date).toHaveValue(tomorrow)
  await expect(dlg.getByRole("note").filter({ hasText: MESSAGE })).toBeVisible()
  await date.fill(today) // typed anyway: it moves to tomorrow
  await expect(date).toHaveValue(tomorrow)
  await shot(page, "407-a-today-disabled-5-59pm")
  await generateReady(page)
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero).toBeVisible({ timeout: 90_000 })
  await expect(main.getByText(dayDate(tomorrow)).first()).toBeVisible()
  await shot(page, "407-b-tomorrow-itinerary")

  // 10:07 AM: today is allowed; Day 1 starts at 10:30 AM (no breakfast), nothing before now, done by 6:00 PM
  await setNow("10:07")
  await openPlanner(page, "Ready-Made Itinerary")
  await dlg.getByRole("button", { name: /Complete Tourism Circuit — select theme/ }).click({ timeout: 60_000 })
  await expect(date).toHaveValue(today, { timeout: 60_000 })
  await expect(dlg.getByRole("note").filter({ hasText: MESSAGE })).toHaveCount(0)
  await generateReady(page)
  await expect(hero).toBeVisible({ timeout: 90_000 })
  await expect(main.getByText(dayDate(today)).first()).toBeVisible()
  const stops = main.locator("article").filter({ hasText: /Entrance Fee|Free/ })
  const times = (await main.innerText()).match(/\d{1,2}:\d{2} (AM|PM)/g)!.map(toMin)
  expect(Math.min(...times)).toBeGreaterThanOrEqual(10 * 60 + 30) // nothing before 10:30 AM
  await expect(main.locator('article[aria-label^="Breakfast:"]')).toHaveCount(0)
  expect(await stops.count()).toBeGreaterThan(0)
  await shot(page, "407-c-today-starts-10-30am")

  // 3:30 PM, Choose My Tourist Spots with three spots today: not enough time → the message, nothing generated
  await setNow("15:30")
  await openPlanner(page, "Choose My Tourist Spots")
  await expect(dlg.getByLabel("Travel Date")).toHaveValue(today, { timeout: 60_000 })
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park", "Naawan Boulevard"])
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  const arrivals = await dlg.getByRole("region", { name: "Schedule & Visit Time" }).locator("select").evaluateAll((l) => l.map((e) => (e as HTMLSelectElement).selectedOptions[0]?.text ?? "").filter((t) => /AM|PM/.test(t)))
  expect(Math.min(...arrivals.map(toMin))).toBe(15 * 60 + 30) // the schedule starts now
  await shot(page, "407-d-schedule-starts-now")
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("dialog").getByRole("alert").filter({ hasText: MESSAGE })).toBeVisible({ timeout: 90_000 })
  await shot(page, "407-e-not-enough-time-message")
})

test("#413 Travel Date: the yellow 'not enough time today' message disappears once a valid date is chosen, and comes back if today is tried again", async ({ page, context }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const phDate = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(d)
  const today = phDate(new Date())
  const plus = (n: number) => phDate(new Date(Date.parse(`${today}T12:00:00+08:00`) + n * 86_400_000))
  const MESSAGE = "There is not enough time to complete your itinerary today. Please select tomorrow or a later date."
  // 5:59 PM in the Philippines: today is closed
  const at = new Date(`${today}T17:59:00+08:00`)
  await page.clock.setSystemTime(at)
  await context.addCookies([{ name: "e2e-now", value: at.toISOString(), url: BASE }])
  const dlg = page.getByRole("dialog")
  const note = dlg.getByRole("note").filter({ hasText: MESSAGE })
  for (const method of ["Ready-Made Itinerary", "Choose My Tourist Spots"] as const) {
    await openPlanner(page, method)
    if (method === "Ready-Made Itinerary") await dlg.getByRole("button", { name: /Complete Tourism Circuit — select theme/ }).click({ timeout: 60_000 })
    const date = dlg.getByLabel("Travel Date")
    await expect(date).toHaveValue(plus(1), { timeout: 60_000 })
    await expect(note).toBeVisible()
    if (method === "Ready-Made Itinerary") await shot(page, "413-a-message-while-today-is-closed")
    // A later date: the message goes away
    await date.fill(plus(3))
    await expect(date).toHaveValue(plus(3))
    await expect(note).toHaveCount(0)
    await expect(date).not.toHaveAttribute("aria-describedby", "travel-date-note")
    if (method === "Ready-Made Itinerary") await shot(page, "413-b-valid-date-no-message")
    // Today again: moved to tomorrow, and the message explains why
    await date.fill(today)
    await expect(date).toHaveValue(plus(1))
    await expect(note).toBeVisible()
    // Opening the date picker to keep tomorrow: only valid days can be picked there, so the message goes
    await date.click()
    await expect(note).toHaveCount(0)
    await expect(date).toHaveValue(plus(1))
    await page.keyboard.press("Escape")
    if (method === "Choose My Tourist Spots") await shot(page, "413-c-choose-spots-tomorrow-no-message")
    await page.goto(`${BASE}/`)
  }
})

test("#414 Personalize without changes: the itinerary can't be shared (only saved privately); after a real change it can be", async ({ page }) => {
  test.setTimeout(400_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  const dlg = page.getByRole("dialog")
  const hero = page.getByRole("region", { name: "Itinerary header" })
  const finalizeAll = async () => {
    await dlg.getByRole("button", { name: /Next: Preferences/ }).click({ timeout: 60_000 })
    await dlg.getByRole("button", { name: /Finalize/ }).click()
    await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
    await expect(hero.getByRole("button", { name: /Finalize Itinerary/ })).toBeVisible({ timeout: 90_000 })
    await hero.getByRole("button", { name: /Finalize Itinerary/ }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  }
  const openSave = async () => {
    await page.getByRole("button", { name: "Save Itinerary" }).first().click()
    const save = page.getByRole("dialog").filter({ hasText: "No account needed" })
    await expect(save.getByLabel("Itinerary title")).toBeVisible({ timeout: 60_000 })
    return save
  }
  const share = (save: ReturnType<Page["getByRole"]>) => save.getByRole("checkbox", { name: /Share this itinerary with other travelers/ })

  await openPlanner(page, "Ready-Made Itinerary")
  await dlg.getByRole("button", { name: /Nature & Waterfalls — select theme/ }).click({ timeout: 60_000 })
  await generateReady(page)
  await expect(hero).toBeVisible({ timeout: 90_000 })
  const before = await page.getByRole("main").locator("article").evaluateAll((l) => l.map((e) => e.getAttribute("aria-label")))

  // Personalize This Trip, change nothing, finish: same plan, sharing stays off with the reason
  await hero.getByRole("button", { name: "Personalize This Trip" }).click()
  await expect(dlg.getByText("Choose Tourist Spots for Day 1")).toBeVisible({ timeout: 60_000 })
  await dlg.getByRole("button", { name: "Review Schedule" }).click()
  await finalizeAll()
  await expect(page.getByRole("button", { name: "Save Itinerary" }).first()).toBeVisible({ timeout: 60_000 })
  await expect.poll(() => page.getByRole("main").locator("article").evaluateAll((l) => l.map((e) => e.getAttribute("aria-label"))), { timeout: 30_000 }).toEqual(before)
  let save = await openSave()
  await expect(share(save)).toBeDisabled({ timeout: 60_000 })
  await expect(share(save)).not.toBeChecked()
  await expect(save).toContainText("Customize this itinerary before sharing it with other travelers.")
  await page.waitForTimeout(600) // the dialog has faded in
  await shot(page, "414-a-personalized-without-changes-not-shareable")
  await save.getByRole("button", { name: "Cancel" }).click()

  // A real change (one tourist spot fewer on Day 1) in a new plan: now it can be shared
  await openPlanner(page, "Ready-Made Itinerary")
  await dlg.getByRole("button", { name: /Nature & Waterfalls — select theme/ }).click({ timeout: 60_000 })
  await generateReady(page)
  await expect(hero.getByRole("button", { name: "Personalize This Trip" })).toBeVisible({ timeout: 90_000 })
  await hero.getByRole("button", { name: "Personalize This Trip" }).click()
  await expect(dlg.getByText("Choose Tourist Spots for Day 1")).toBeVisible({ timeout: 60_000 })
  // Day 1 is full (four spots): take one out
  await dlg.getByRole("group", { name: "Available tourist spots" }).locator('button[aria-pressed="true"]').first().click()
  await expect(dlg.getByRole("status", { name: "Selected for this day" })).toContainText("3 spots")
  await dlg.getByRole("button", { name: "Review Schedule" }).click()
  await finalizeAll()
  save = await openSave()
  await expect(share(save)).toBeEnabled({ timeout: 60_000 })
  await expect(save).not.toContainText("Customize this itinerary before sharing")
  await page.waitForTimeout(600)
  await shot(page, "414-b-changed-plan-shareable")
  await save.getByRole("button", { name: "Cancel" }).click() // nothing saved
})

test("#415 Tourist Spot Review after a check-in: the card's header says 'Tourist Spot Review', not 'Visitor Check-in (Tourist Spot + Accommodation)'", async ({ page }) => {
  test.skip(!process.env.E2E_DEMO, "writes a test check-in (demo database); clean up with cleanupVisitors.ts")
  test.setTimeout(300_000)
  await page.setViewportSize({ width: 612, height: 900 })
  await page.goto(`${BASE}/visit/beat-naawan-resort`)
  const card = page.locator("main, body").first()
  await expect(page.getByText("Visitor Check-in (Tourist Spot + Accommodation)")).toBeVisible({ timeout: 60_000 })
  await page.getByRole("radiogroup", { name: "Visit type" }).getByRole("radio", { name: /^Tourist Spot Visit/ }).click()
  await page.getByRole("button", { name: "Next", exact: true }).click()
  await expect(page.locator("#visitorName")).toBeVisible({ timeout: 60_000 })
  await page.locator("#visitorName").fill("Review Header (E2E delete me)")
  await page.locator("#groupSize").fill("1")
  await page.locator("#maleCount").fill("1")
  await page.locator("#femaleCount").fill("0")
  await page.locator("#residence").fill("Cagayan de Oro City")
  await pickProvince(page)
  await page.getByRole("button", { name: /Submit Check-in/ }).click()
  await expect(page.getByRole("heading", { name: "Check-In Successful!" })).toBeVisible({ timeout: 60_000 })
  await page.getByRole("region", { name: "Rate your visit" }).getByRole("button", { name: "Rate & Review" }).click()
  const form = page.getByRole("form", { name: "Tourist Spot Review" })
  await expect(form).toBeVisible({ timeout: 60_000 })
  await expect(card.getByText("Tourist Spot Review", { exact: true })).toBeVisible()
  await expect(card.getByText("Rate and review your visit to BEAT Naawan Resort")).toBeVisible()
  await expect(page.getByText(/Visitor Check-in \(/)).toHaveCount(0)
  await expect(page.getByText("Fill in your group details below")).toHaveCount(0)
  await expect(page.getByRole("heading", { name: /Tourist Spot Review/ })).toHaveCount(0) // said once, in the header
  await shot(page, "415-a-tourist-spot-review-header")
  // Back to the list of services: a general header; Accommodation Review when that one is open
  const back = form.getByRole("button", { name: "Back" })
  if (await back.count()) {
    await back.click()
    await expect(card.getByText("Rate & Review", { exact: true }).first()).toBeVisible()
    const acc = page.getByRole("list", { name: "Services to review" }).getByRole("listitem").filter({ hasText: "Accommodation" })
    if (await acc.count()) {
      await acc.first().click()
      await expect(card.getByText("Accommodation Review", { exact: true })).toBeVisible()
      await shot(page, "415-b-accommodation-review-header")
    }
  }
})

test("#416 no QR Code section inside the Edit / Manage pages of tourist spots, dining and accommodations (admin and manager); QR Code Management keeps them", async ({ page, browser }) => {
  test.skip(!process.env.E2E_FIXTURES, "needs tests/e2e/support/fixture416.ts create (demo database); remove it after")
  test.setTimeout(400_000)
  await page.setViewportSize({ width: 1440, height: 1000 })
  await adminLogin(page)
  for (const [list, heading] of [["destinations", "Tourist Spot"], ["dining", "Dining"], ["accommodations", "Accommodation"]] as const) {
    await page.goto(`${BASE}/admin/${list}`)
    const row = page.locator("tbody tr").first()
    await expect(row).toBeVisible({ timeout: 60_000 })
    await row.getByRole("button").last().click()
    await page.getByRole("menuitem", { name: /Edit/ }).first().click()
    await expect(page).toHaveURL(new RegExp(`/admin/${list}/[^/]+/edit`), { timeout: 60_000 })
    await expect(page.locator("form").first()).toBeVisible({ timeout: 60_000 })
    await page.waitForLoadState("networkidle").catch(() => {})
    await expect(page.getByRole("region", { name: "QR Codes" })).toHaveCount(0)
    await expect(page.locator("#qr-codes")).toHaveCount(0)
    await expect(page.getByRole("img", { name: /QR code/i })).toHaveCount(0)
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(400)
    await shot(page, `416-a-admin-${heading.toLowerCase().replace(" ", "-")}-edit-no-qr`)
  }

  // Manager (a throwaway manager with draft records): Manage pages without QR; QR Codes page keeps them
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
  const m = await ctx.newPage()
  await m.goto(`${BASE}/manager/login`)
  await m.locator('input[type="email"]').first().fill("e2e.manage416@lakbaynaawan.test")
  await m.locator('input[type="password"]').first().fill("E2eManage416")
  await m.locator('button[type="submit"]').first().click()
  await m.waitForURL(`${BASE}/manager`, { timeout: 90_000 })
  for (const [path, name] of [["spot", "E2E 416 Spot"], ["accommodations", "E2E 416 Stay"]]) {
    await m.goto(`${BASE}/manager/${path}`)
    await expect(m.getByRole("main").getByText(name).first()).toBeVisible({ timeout: 60_000 })
    await m.waitForLoadState("networkidle").catch(() => {})
    await expect(m.getByRole("region", { name: "QR Codes" })).toHaveCount(0)
    await expect(m.locator("#qr-codes")).toHaveCount(0)
    await expect(m.getByRole("img", { name: /QR code/i })).toHaveCount(0)
    await m.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await m.waitForTimeout(400)
    await shot(m, `416-b-manager-${path}-manage-no-qr`)
  }
  await m.goto(`${BASE}/manager/qr-codes`)
  // Every establishment is managed here (drafts get their QR once published)
  for (const name of ["E2E 416 Spot", "E2E 416 Stay"])
    await expect(m.getByRole("region", { name })).toContainText(/Check-In & Review QR/, { timeout: 120_000 })
  await shot(m, "416-c-manager-qr-code-management")
  await ctx.close()
})

test("#417 images: a placeholder while loading, a retry straight from storage when the image service fails, then 'Image unavailable' instead of a broken image or file name — public site, admin and manager", async ({ page: first0, browser }) => {
  test.setTimeout(400_000)
  // Each part in a fresh browser, so pictures cached by an earlier part don't hide what's being checked
  let page = first0
  let ctx: Awaited<ReturnType<typeof browser.newContext>> | null = null
  const fresh = async () => {
    await ctx?.close()
    ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 } })
    await ctx.addCookies([{ name: "e2e-now", value: new Date().toISOString(), url: BASE }])
    page = await ctx.newPage()
    imgs = page.locator("img[data-image-state]")
  }
  await page.setViewportSize({ width: 1440, height: 1000 })
  let imgs = page.locator("img[data-image-state]")
  const states = async () => imgs.evaluateAll((l) => l.map((e) => e.getAttribute("data-image-state")))
  const settle = async () => {
    // scroll through so lazy images load
    await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 600) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)) } window.scrollTo(0, 0) })
    await expect.poll(async () => (await states()).filter((s) => s === "loading").length, { timeout: 120_000 }).toBe(0)
  }

  // Normal: every image on the public pages loads
  for (const path of ["/", "/destinations", "/dining", "/accommodations"]) {
    await page.goto(`${BASE}${path}`)
    await expect(imgs.first()).toBeAttached({ timeout: 60_000 })
    await settle()
    const s = await states()
    expect(s.filter((x) => x === "fallback"), `${path}: ${s.length} images`).toEqual([])
  }
  await shot(page, "417-a-accommodations-all-loaded")

  // Slow images: a soft placeholder until they arrive
  await fresh()
  await page.route(/\/_next\/image/, async (r) => { await new Promise((res) => setTimeout(res, 8000)); await r.continue().catch(() => {}) })
  await page.goto(`${BASE}/dining`, { waitUntil: "domcontentloaded" }) // "load" would wait for the slow pictures
  const first = page.locator('img[data-image-state][src*="/_next/image"]').first()
  await expect(first).toHaveAttribute("data-image-state", "loading", { timeout: 60_000 })
  await expect(first).toHaveClass(/animate-pulse/)
  await page.evaluate(() => window.scrollTo(0, 420))
  await page.screenshot({ path: `${OUT}/417-b-loading-placeholder.png` }) // now, before the pictures arrive
  await expect(first).toHaveAttribute("data-image-state", "loaded", { timeout: 60_000 })
  await page.unroute(/\/_next\/image/, undefined).catch(() => {})

  // The image service fails: each picture is fetched straight from storage instead
  await fresh()
  await page.route(/\/_next\/image/, (r) => r.fulfill({ status: 502, body: "" }))
  await page.goto(`${BASE}/dining`)
  await expect(imgs.first()).toBeAttached({ timeout: 60_000 })
  await settle()
  const direct = await states()
  expect(direct.filter((x) => x === "fallback")).toEqual([])
  expect(await page.locator('img[data-image-state="loaded"]:not([src*="/_next/image"])').count()).toBeGreaterThan(0)
  await shot(page, "417-c-image-service-down-still-loaded")

  // Storage fails too: "Image unavailable", never a broken image or its alt text
  await fresh()
  await page.route(/\/_next\/image/, (r) => r.fulfill({ status: 502, body: "" }))
  await page.route(/supabase\.co|cloudinary\.com|\/demo\/placeholders\//, (r) => r.fulfill({ status: 404, body: "" }))
  await page.goto(`${BASE}/dining`)
  await expect(imgs.first()).toBeAttached({ timeout: 60_000 })
  await settle()
  // Uploaded pictures (storage) show the fallback; the site's own files (logo) still load
  const fallen = await states()
  expect(fallen.filter((x) => x === "fallback").length).toBeGreaterThan(0)
  expect(await page.locator('img[data-image-state="loaded"]').evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => /supabase\.co|cloudinary\.com|demo%2Fplaceholders|\/demo\/placeholders\//.test(i.src)).length)).toBe(0)
  const broken = await imgs.evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).length)
  expect(broken).toBe(0)
  await shot(page, "417-d-fallback-image-unavailable")
  await page.unrouteAll({ behavior: "ignoreErrors" })

  // Admin portal: dining list images load (and the same fallback applies)
  await fresh()
  await adminLogin(page)
  await page.goto(`${BASE}/admin/dining`)
  await expect(imgs.first()).toBeAttached({ timeout: 60_000 })
  await settle()
  expect((await states()).filter((x) => x === "fallback")).toEqual([])
  await shot(page, "417-e-admin-dining-images")
  const admin = await ctx!.storageState()
  await ctx!.close()
  ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: admin })
  page = await ctx.newPage()
  imgs = page.locator("img[data-image-state]")
  await page.route(/supabase\.co|cloudinary\.com|\/demo\/placeholders\/|_next\/image/, (r) => r.fulfill({ status: 404, body: "" }))
  await page.goto(`${BASE}/admin/dining`)
  await expect(imgs.first()).toBeAttached({ timeout: 60_000 })
  await settle()
  expect((await states()).filter((x) => x === "fallback").length).toBeGreaterThan(0)
  expect(await imgs.evaluateAll((l) => (l as HTMLImageElement[]).filter((i) => i.complete && i.naturalWidth === 0).length)).toBe(0)
  await shot(page, "417-f-admin-dining-fallback")
  await ctx?.close()
})
