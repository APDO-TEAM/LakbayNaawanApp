import { test, expect, type Page } from "@playwright/test"

/**
 * Feature walkthroughs that capture screenshots as ticket evidence.
 * Read-only: nothing is saved or submitted.
 * Run: EVIDENCE_DIR=/some/dir npx playwright test tests/e2e/evidence.spec.ts
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000"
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
async function touristMenu(page: Page, item: "My Profile" | "Sign Out") {
  await page.getByRole("button", { name: "User menu" }).click()
  await page.getByRole("menuitem", { name: item }).click()
  if (item === "Sign Out") await page.getByRole("dialog").getByRole("button", { name: "Sign Out" }).click()
}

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

/** Step 2 "Trip Details" + Step 3 "Preferences", then Finalize → Yes, Finalize (#216/#218). */
async function fillPanels(page: Page, o: { days?: number; overnight?: boolean; meals?: boolean; budget?: string; priority?: "Save Money" | "Save Time"; travelers?: number } = {}) {
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("region", { name: "Trip Details" })).toBeVisible({ timeout: 60_000 })
  const days = o.days ?? 1
  await dlg.getByLabel("Number of Days").selectOption(String(days))
  if (days > 1 && o.overnight !== undefined) await dlg.getByRole("button", { name: `Stay overnight: ${o.overnight ? "Yes" : "No"}` }).click()
  for (let n = 1; n < (o.travelers ?? 1); n++) await dlg.getByRole("button", { name: "More Adults" }).click()
  const next = dlg.getByRole("button", { name: /Next: Preferences/ })
  await expect(next).toBeEnabled({ timeout: 90_000 }) // the schedule is ready
  await next.click()
  await expect(dlg.getByRole("region", { name: "Travel Priority" })).toBeVisible()
  if (o.priority) await dlg.getByRole("button", { name: o.priority, exact: true }).click()
  if (o.meals) await dlg.getByRole("switch", { name: /Include Nearby Meal Recommendations/ }).click()
  if (o.budget) {
    await dlg.getByRole("button", { name: /More Preferences/ }).click()
    await dlg.getByLabel(/Total trip budget/).fill(o.budget)
  }
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
}

/** Step 1 "Tourist Spots": search and select each spot, then Next: Trip Details. */
async function pickSpots(page: Page, spots: string[]) {
  const dlg = page.getByRole("dialog")
  const search = dlg.getByRole("textbox", { name: "Search tourist spots" })
  for (const spot of spots) {
    await search.fill(spot, { timeout: 60_000 })
    await dlg.getByRole("button", { name: spot, exact: true }).click()
  }
  await search.fill("")
  await dlg.getByRole("button", { name: /Next: Trip Details/ }).click()
}

/** A ready-made theme personalized: the given days with overnight stay, meals and a ₱30,000 budget. */
async function fillRestAndGenerate(page: Page, theme: RegExp = /Complete Tourism Circuit/i) {
  await page.getByRole("dialog").getByRole("button", { name: theme }).click({ timeout: 60_000 })
  await page.getByRole("region", { name: "Itinerary header" }).getByRole("button", { name: "Personalize This Trip" }).click({ timeout: 90_000 })
  await page.getByRole("dialog").getByRole("button", { name: /Next: Trip Details/ }).click({ timeout: 60_000 }) // Step 1: the theme's spots are already chosen
  await fillPanels(page, { days: pendingDays.get(page) ?? 1, overnight: true, meals: true, budget: "30000" })
}

/** Confirms the shared confirmation panel (Revision Report v3 §1.2). */
async function confirmPanel(page: Page, confirmLabel: string) {
  const panel = page.getByRole("dialog")
  await expect(panel.getByRole("button", { name: confirmLabel })).toBeVisible()
  await expect(panel.getByRole("button", { name: "Cancel" })).toBeVisible()
  await panel.getByRole("button", { name: confirmLabel }).click()
  await expect(panel).toBeHidden({ timeout: 20_000 })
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

test.describe.configure({ mode: "serial", timeout: 180_000 })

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

test("#193 Admin and Tourist signed in in the same browser: separate sessions, each opens only its own pages", async ({ page, browser }) => {
  test.skip(!process.env.E2E_TOURIST_ACCOUNTS, "creates a tourist account — run tests/e2e/support/cleanup177.ts afterwards")
  const email = `e2e.tourist.${Date.now().toString(36)}@lakbaynaawan.test`
  const password = "Tourist2026"

  // Admin signs in, then a tourist account is created and signed in — same browser
  await adminLogin(page)
  await page.goto(`${BASE}/account/sign-up`)
  const signUp = page.getByRole("form", { name: "Create Account" })
  await signUp.locator("#name").fill("Role Check")
  await signUp.locator("#email").fill(email)
  await signUp.locator("#password").fill(password)
  await signUp.locator("#confirmPassword").fill(password)
  await signUp.getByRole("button", { name: "Create Account" }).click()
  await page.waitForURL(/\/account$/, { timeout: 90_000 })
  const cookies = (await page.context().cookies()).map((c) => c.name)
  expect(cookies.some((n) => /ln-tourist\.session-token/.test(n))).toBe(true)
  expect(cookies.some((n) => /authjs\.session-token/.test(n))).toBe(true)

  // Admin Notifications still opens for the admin (no "TOURIST" Access Denied)
  await page.goto(`${BASE}/admin/notifications`)
  await expect(page).toHaveURL(/\/admin\/notifications/, { timeout: 60_000 })
  await expect(page.getByText("Access Denied")).toHaveCount(0)
  await expect(page.getByText("Your recent notifications and alerts.")).toBeVisible({ timeout: 60_000 })
  await shot(page, "193-a-admin-notifications")

  // Tourist My Profile opens the Tourist Profile (not the Admin)
  await page.goto(`${BASE}/account`)
  await touristMenu(page, "My Profile")
  await expect(page).toHaveURL(/\/account\/profile$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { name: "My Profile" })).toBeVisible()
  await expect(page.getByText(email).first()).toBeVisible()
  await shot(page, "193-b-tourist-profile")

  // Back and forth: each side keeps its own account
  await page.goto(`${BASE}/admin`)
  await expect(page).toHaveURL(/\/admin$/, { timeout: 60_000 })
  await page.goto(`${BASE}/account/notifications`)
  await expect(page).toHaveURL(/\/account\/notifications$/, { timeout: 60_000 })
  await page.goto(`${BASE}/itinerary`)
  await expect(page.locator("header").getByRole("link", { name: "My Account" })).toBeVisible({ timeout: 60_000 })

  // Tourist only: staff pages ask for the staff login; Admin only: tourist pages ask for the tourist sign-in
  const touristOnly = await browser.newContext()
  await touristOnly.addCookies((await page.context().cookies()).filter((c) => /ln-tourist/.test(c.name)))
  const t = await touristOnly.newPage()
  await t.goto(`${BASE}/admin/notifications`)
  await expect(t).toHaveURL(/\/admin\/login/, { timeout: 60_000 })
  await t.goto(`${BASE}/manager`)
  await expect(t).toHaveURL(/\/admin\/login/, { timeout: 60_000 })
  await touristOnly.close()
  const adminOnly = await browser.newContext()
  await adminOnly.addCookies((await page.context().cookies()).filter((c) => !/ln-tourist/.test(c.name)))
  const a = await adminOnly.newPage()
  await a.goto(`${BASE}/account/profile`)
  await expect(a).toHaveURL(/\/account\/sign-in/, { timeout: 60_000 })
  await adminOnly.close()

  // Tourist Sign Out leaves the admin signed in
  await page.goto(`${BASE}/account`)
  await touristMenu(page, "Sign Out")
  await page.waitForURL(`${BASE}/`, { timeout: 60_000 })
  await page.goto(`${BASE}/admin/notifications`)
  await expect(page).toHaveURL(/\/admin\/notifications/, { timeout: 60_000 })
  await page.goto(`${BASE}/account/profile`)
  await expect(page).toHaveURL(/\/account\/sign-in/, { timeout: 60_000 })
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

test("#190 activity page: only Back to the spot in the cover; photos in HD, small ones never stretched", async ({ page }) => {
  await page.goto(`${BASE}/activities/beach/beat-naawan-resort`)
  const cover = page.getByRole("region", { name: /cover$/ })
  await expect(cover.getByRole("link", { name: /BEAT Naawan Resort/ })).toBeVisible({ timeout: 60_000 }) // Back to BEAT Naawan Resort
  await expect(cover.getByRole("link", { name: /View Destination/ })).toHaveCount(0)
  const main = cover.locator("button[aria-label='Open photo full screen'] img:not([aria-hidden])")
  await expect(main).toHaveAttribute("src", /q=90/) // HD cover (Next only serves listed qualities)
  await imagesLoaded(page)
  await shot(page, "190-a-cover-hd")
  // A photo smaller than the cover: shown at its own size over a blurred fill, not stretched
  await cover.getByRole("button", { name: "Show photo 3" }).click()
  await expect(main).toHaveClass(/object-contain/, { timeout: 30_000 })
  await expect(cover.locator("img[aria-hidden]")).toHaveCount(1)
  await imagesLoaded(page)
  await page.waitForTimeout(500)
  await shot(page, "190-b-small-photo-not-stretched")
  // A large photo still fills the cover
  await cover.getByRole("button", { name: "Show photo 1" }).click()
  await expect(main).toHaveClass(/object-cover/, { timeout: 30_000 })
})

test("#192 Tourist Account profile menu: name and email, My Profile, red Sign Out, no Settings; not in the sidebar", async ({ page }) => {
  test.skip(!process.env.E2E_TOURIST_ACCOUNTS, "creates a tourist account — run tests/e2e/support/cleanup177.ts afterwards")
  const email = `e2e.tourist.${Date.now().toString(36)}@lakbaynaawan.test`
  await page.goto(`${BASE}/account/sign-up`)
  const signUp = page.getByRole("form", { name: "Create Account" })
  await signUp.locator("#name").fill("Maria Santos")
  await signUp.locator("#email").fill(email)
  await signUp.locator("#password").fill("Tourist2026")
  await signUp.locator("#confirmPassword").fill("Tourist2026")
  await signUp.getByRole("button", { name: "Create Account" }).click()
  await page.waitForURL(/\/account$/, { timeout: 90_000 })

  const sidebar = page.getByRole("navigation", { name: "Tourist Account" }).first()
  await expect(sidebar.getByRole("link", { name: /^Notifications/ })).toBeVisible()
  await expect(sidebar.getByRole("link", { name: /My Profile/ })).toHaveCount(0)
  await expect(sidebar.getByRole("button", { name: /Sign Out/ })).toHaveCount(0)
  await expect(page.locator("header").getByRole("link", { name: /^Notifications/ })).toBeVisible() // the bell stays

  await page.getByRole("button", { name: "User menu" }).click()
  const menu = page.getByRole("menu")
  await expect(menu).toContainText("Maria Santos")
  await expect(menu).toContainText(email)
  await expect(menu.getByRole("menuitem")).toHaveText(["My Profile", "Sign Out"]) // no Settings
  await expect(menu.getByRole("menuitem", { name: "Sign Out" })).toHaveClass(/text-red-600/)
  await page.waitForTimeout(300)
  await shot(page, "192-a-profile-menu")
  await menu.getByRole("menuitem", { name: "My Profile" }).click()
  await expect(page).toHaveURL(/\/account\/profile$/, { timeout: 60_000 })

  await touristMenu(page, "Sign Out")
  await page.waitForURL(`${BASE}/`, { timeout: 60_000 })
  await expect(page.locator("header").getByRole("link", { name: "Sign In" })).toBeVisible({ timeout: 60_000 })
})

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
    const card = tourist.getByRole("dialog").getByRole("button", { name: new RegExp(`${theme} — view itinerary`) })
    await expect(card).toContainText(`${names.length} destination`, { timeout: 60_000 }) // the count matches the published assignments
    if (!names.length) { await expect(card).toBeDisabled(); continue }
    await card.click()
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
  const registered = ["Tricycle", "Habal-habal", "Bajaj", "Jeepney", "Van"].filter((t) => new RegExp(`\\b${t}\\b`).test(text))
  expect(registered).toContain("Bajaj")
  expect(registered).not.toContain("Van")

  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["BEAT Naawan Resort", "Berteri Resort"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  const types = dlg.getByRole("group", { name: "Type of local transportation" })
  await expect(types.getByRole("button")).toHaveText(["Any", ...["Tricycle", "Habal-habal", "Bajaj", "Jeepney", "Van"].filter((t) => registered.includes(t))])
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
    const card = dlg.getByRole("button", { name: new RegExp(`${theme} — view itinerary`) })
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

test("#211 Save Draft: a guest is asked to create an account or sign in, and the itinerary is saved to My Plans right after", async ({ page }) => {
  test.skip(!process.env.E2E_TOURIST_ACCOUNTS, "creates a tourist account — run tests/e2e/support/cleanup177.ts afterwards")
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Bolyok Spring", "Berteri Resort"])
  await fillPanels(page, { days: 1 })
  // Save Draft comes before Finalize
  const header = page.getByRole("region", { name: "Itinerary header" })
  await expect(header.getByRole("button")).toHaveText(["New Plan", "Save Draft", "Personalize This Trip", "Finalize Itinerary"])
  await page.getByRole("button", { name: "Save Draft" }).click()
  const pop = page.getByRole("dialog")
  await expect(pop).toContainText("Want to save your itinerary for later? Create an account or sign in to save and access your travel plans anytime.")
  for (const b of ["Create Account", "Sign In", "Maybe Later"]) await expect(pop.getByRole("button", { name: b })).toBeVisible()
  await page.waitForTimeout(300)
  await shot(page, "211-a-save-draft-guest")
  // Maybe Later keeps the itinerary on screen
  await pop.getByRole("button", { name: "Maybe Later" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible()

  // Create Account → back to the planner → saved to My Plans, nothing lost
  await page.getByRole("button", { name: "Save Draft" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Create Account" }).click()
  await page.waitForURL(/\/account\/sign-up\?callbackUrl=/, { timeout: 60_000 })
  const signUp = page.getByRole("form", { name: "Create Account" })
  await signUp.locator("#name").fill("Draft Saver")
  await signUp.locator("#email").fill(`e2e.tourist.${Date.now().toString(36)}@lakbaynaawan.test`)
  await signUp.locator("#password").fill("Tourist2026")
  await signUp.locator("#confirmPassword").fill("Tourist2026")
  await signUp.getByRole("button", { name: "Create Account" }).click()
  await page.waitForURL(/\/itinerary\?plan=.+&saved=1/, { timeout: 90_000 })
  await expect(page.getByRole("status").filter({ hasText: "Your itinerary is saved to My Plans" })).toBeVisible()
  const stops = await page.locator('[aria-label^="More options for "]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!.replace("More options for ", "")).sort())
  expect(stops).toEqual(["Berteri Resort", "Bolyok Spring"]) // the same itinerary
  await shot(page, "211-b-saved-after-sign-up")
  await page.goto(`${BASE}/account/plans`)
  await expect(page.getByRole("article").first()).toContainText("Draft", { timeout: 60_000 })
})

test("#217 Plan My Itinerary modal: approved header, two even cards with icon, description, two benefits and Continue", async ({ page }) => {
  await page.goto(`${BASE}/itinerary`)
  await page.getByRole("button", { name: /Plan My Itinerary/ }).click({ timeout: 60_000 })
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("heading", { name: "Plan My Itinerary" })).toBeVisible()
  await expect(dlg).toContainText("How would you like to plan your Naawan trip?")
  await expect(dlg.getByRole("button", { name: "Close" })).toBeVisible()
  const cards = { "Ready-Made Itinerary": ["No questions to answer", "Use it as-is or personalize it"], "Choose My Tourist Spots": ["Two quick preference panels", "Save Money or Save Time"] }
  const sizes: number[] = []
  for (const [title, points] of Object.entries(cards)) {
    const card = dlg.getByRole("article", { name: title })
    await expect(card.getByRole("heading", { name: title })).toBeVisible()
    for (const p of points) await expect(card.getByRole("listitem").filter({ hasText: p })).toBeVisible()
    await expect(card.getByRole("button", { name: /Continue/ })).toBeVisible()
    sizes.push(await card.evaluate((e) => (e as HTMLElement).offsetWidth)) // layout width, not the opening zoom
  }
  expect(Math.abs(sizes[0] - sizes[1])).toBeLessThan(2) // even cards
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

test("#216 Personalize This Trip: theme spots preselected, Optimize My Route, schedule by day with times and lengths, stay, Finalize", async ({ page }) => {
  await openAutomated(page)
  const dlg = page.getByRole("dialog")
  const card = dlg.getByRole("button", { name: /Nature & Waterfalls — view itinerary/ })
  const themeCount = Number((await card.innerText({ timeout: 60_000 })).match(/(\d+) destination/)![1])
  await card.click()
  const ready = page.getByRole("region", { name: "Itinerary header" })
  await expect(ready).toBeVisible({ timeout: 90_000 })
  const planStops = await page.locator('[aria-label^="More options for "]').count()
  await ready.getByRole("button", { name: "Personalize This Trip" }).click()

  // Step 1: the theme, its spots only, the plan's spots already chosen, Optimize My Route
  await expect(dlg.getByRole("heading", { name: "Personalize This Trip" })).toBeVisible()
  await expect(dlg).toContainText("Selected Theme")
  await expect(dlg).toContainText("Nature & Waterfalls")
  await expect(dlg.getByRole("status").filter({ hasText: /Selected/ })).toHaveText(new RegExp(`^${planStops} Spots? Selected`))
  const available = dlg.getByRole("region", { name: "Available spots" })
  await expect(available.getByRole("heading", { name: "Available Spots in This Theme" })).toBeVisible()
  await expect(available.getByRole("button", { pressed: true }).or(available.getByRole("button", { pressed: false })).filter({ hasNot: page.locator("select") })).toHaveCount(themeCount)
  const optimize = dlg.getByRole("switch", { name: "Optimize My Route" })
  await expect(optimize).toBeChecked()
  await imagesLoaded(page)
  await shot(page, "216-a-step1-tourist-spots")
  await optimize.click() // keep my own order
  await dlg.getByRole("button", { name: /Next: Trip Details/ }).click()

  // Step 2: 2 days with an overnight stay, travelers, start, date; the schedule by day
  await dlg.getByLabel("Number of Days").selectOption("2")
  await dlg.getByRole("button", { name: "Stay overnight: Yes" }).click()
  await dlg.getByRole("button", { name: "More Adults" }).click()
  const day1 = dlg.getByRole("region", { name: "Day 1" })
  await expect(day1.getByRole("listitem").first()).toBeVisible({ timeout: 90_000 })
  await expect(dlg.getByRole("region", { name: "Day 2" })).toBeVisible()
  const first = day1.getByRole("listitem").first()
  const firstName = (await first.getAttribute("aria-label"))!
  await first.getByLabel(/^Arrival at/).selectOption("09:30")
  await first.getByLabel(/^Visit length at/).selectOption("90")
  await shot(page, "216-b-step2-trip-details")
  // Auto Set Schedule asks before replacing my own times
  await dlg.getByRole("button", { name: /Auto Set Schedule/ }).click()
  await expect(page.getByRole("dialog").filter({ hasText: "Replace your schedule?" })).toBeVisible()
  await page.getByRole("button", { name: "Keep My Schedule" }).click()
  await expect(day1.getByRole("listitem", { name: firstName }).getByLabel(/^Arrival at/)).toHaveValue("09:30")
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()

  // Step 3: the summary, priority, transport, meals, the stay for the night
  await expect(dlg).toContainText("2 Days (With Overnight)")
  await expect(dlg).toContainText("2 Adults")
  const stayCard = dlg.getByRole("region", { name: "Accommodation Preferences" })
  await stayCard.getByRole("button", { name: /Choose|Change/ }).click()
  const stayName = (await stayCard.getByRole("option").first().innerText()).split("\n")[0].trim()
  await stayCard.getByRole("option").first().getByRole("button").click()
  await expect(stayCard).toContainText(stayName)
  await shot(page, "216-c-step3-preferences")
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  const confirm = page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" })
  await expect(confirm).toContainText("Are you sure you want to finalize your itinerary? Your selected destinations, trip details, and preferences will be applied to your travel plan.")
  await page.waitForTimeout(300)
  await shot(page, "216-d-finalize-confirm")
  await confirm.getByRole("button", { name: "Yes, Finalize" }).click()

  // The plan follows the schedule and the stay
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  await expect(page.locator('dl[aria-label="Trip stats"]')).toContainText("2 Days / 1 Night")
  const timeline = page.getByRole("main")
  await expect(timeline).toContainText(firstName)
  await expect(timeline).toContainText(/9:30 AM –\s*11:00 AM\s*\(1\.5 hrs\)/) // the time and visit length I set
  await expect(page.getByText(stayName).first()).toBeVisible()
})

test("#218 Choose My Tourist Spots uses the same steps as Personalize This Trip, without a theme, starting empty, all spots", async ({ page }) => {
  await openPlanner(page, "Choose My Tourist Spots")
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("heading", { name: "Choose My Tourist Spots" })).toBeVisible({ timeout: 60_000 })
  await expect(dlg.getByText("Selected Theme")).toHaveCount(0)
  await expect(dlg.getByRole("status").filter({ hasText: /Selected/ })).toHaveText(/^0 Spots Selected/)
  const available = dlg.getByRole("region", { name: "Available spots" })
  await expect(available.getByRole("heading", { name: "Available Tourist Spots" })).toBeVisible()
  expect(await available.getByRole("button", { pressed: false }).count()).toBeGreaterThan(5) // every published spot, no theme filter
  await expect(dlg.getByRole("switch", { name: "Optimize My Route" })).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "218-a-step1-same-design")
  await pickSpots(page, ["BEAT Naawan Resort", "Bolyok Spring"])
  // Same Step 2 and Step 3
  await expect(dlg.getByRole("region", { name: "Trip Details" })).toBeVisible()
  await expect(dlg.getByRole("region", { name: "Schedule & Visit Time" })).toBeVisible()
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  for (const r of ["Travel Priority", "Preferred Transportation", "Include Nearby Meal Recommendations", "More Preferences"]) await expect(dlg.getByRole("region", { name: r })).toBeVisible()
  await shot(page, "218-b-step3-same-design")
  // Finalize asks first; Cancel keeps everything
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  const confirm = page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" })
  await confirm.getByRole("button", { name: "Cancel" }).click()
  await expect(confirm).toHaveCount(0)
  await expect(dlg.getByRole("region", { name: "Travel Priority" })).toBeVisible()
  await dlg.getByRole("button", { name: /Back: Trip Details/ }).click()
  await dlg.getByRole("button", { name: /Back: Tourist Spots/ }).click()
  await expect(dlg.getByRole("status").filter({ hasText: /Selected/ })).toHaveText(/^2 Spots Selected/)
})

test("#214 final itinerary design: hero with two actions, icon stats, destination cards with How to Get There inside, dining and stay cards, Day Route sidebar", async ({ page }) => {
  await openAutomated(page)
  await page.getByRole("dialog").getByRole("button", { name: /Nature & Waterfalls — view itinerary/ }).click({ timeout: 60_000 })
  const hero = page.getByRole("region", { name: "Itinerary header" })
  await expect(hero).toContainText("Ready-Made Itinerary", { timeout: 90_000 })
  await expect(hero).toContainText("Nature & Waterfalls")
  await expect(hero).toContainText("A prepared 1-day plan from Naawan Bus Terminal.")
  for (const b of ["Save Draft", "Personalize This Trip", "Finalize Itinerary"]) await expect(hero.getByRole("button", { name: b })).toBeVisible()
  await expect(hero.getByRole("button", { name: /Back to Itinerary Themes/ })).toBeVisible()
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
  const firstStop = page.getByRole("main").getByRole("article").first()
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
  await hero.getByRole("button", { name: "Personalize This Trip" }).click()
  await page.getByRole("dialog").getByRole("button", { name: /Next: Trip Details/ }).click()
  await fillPanels(page, { days: 2, overnight: true, meals: true })
  const main = page.getByRole("main")
  const meal = main.getByRole("article", { name: /^(Breakfast|Lunch|Dinner): / }).first()
  await expect(meal).toContainText("Not Included in Trip Total")
  await expect(meal.getByRole("button", { name: /Change Dining/ })).toBeVisible()
  const stay = main.getByRole("article", { name: /^Check-in: / }).first()
  await expect(stay).toContainText("/night")
  await expect(stay.getByRole("button", { name: /Change Accommodation/ })).toBeVisible()
  await expect(page.getByRole("region", { name: "Day 1 Summary" })).toBeVisible()
  await expect(page.locator('dl[aria-label="Cost categories"]')).toContainText("Accommodation")
  await expect(page.getByLabel("Suggested meals")).toContainText("Not Included in Total")
  await imagesLoaded(page)
  await shot(page, "214-b-two-days-dining-stay", true)
})

test("#162 unified planner: one Plan My Itinerary button, Ready-Made themes, Choose My Tourist Spots with two short panels", async ({ page }) => {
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
  const circuit = dlg.getByRole("button", { name: /Complete Tourism Circuit — view itinerary/ })
  await expect(circuit).toBeVisible({ timeout: 60_000 })
  await expect(circuit.locator("img")).toHaveCount(1)
  await imagesLoaded(page)
  await shot(page, "162-c-ready-made-themes")
  await circuit.click()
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
  await dlg.getByRole("button", { name: /Next: Trip Details/ }).click()
  await expect(dlg.getByLabel("Number of Days")).toHaveValue("1")
  await expect(dlg.getByLabel("Starting Point")).toHaveValue("bus-terminal")
  await expect(dlg.getByRole("button", { name: /Stay overnight/ })).toHaveCount(0) // a day trip
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)

  // Back to Itinerary Themes → back to the two methods → Choose My Tourist Spots: search, category filter, select, remove
  await page.context().clearCookies() // a new guest (one free plan each — see the guest test)
  await ready.getByRole("button", { name: /Back to Itinerary Themes/ }).click()
  await dlg.getByRole("button", { name: "Back" }).click({ timeout: 60_000 })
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
  await expect(dlg.getByRole("region", { name: "Travel Priority" })).toBeVisible()
  await expect(dlg.getByRole("button", { name: /More Preferences/ })).toHaveAttribute("aria-expanded", "false")
  await dlg.getByRole("button", { name: "Save Time", exact: true }).click()
  await dlg.getByRole("group", { name: "Type of local transportation" }).getByRole("button", { name: "Tricycle" }).click()
  await dlg.getByRole("switch", { name: /Include Nearby Meal Recommendations/ }).click()
  await shot(page, "162-g-panel-2-preferences")
  // Back keeps the answers
  await dlg.getByRole("button", { name: /Back: Trip Details/ }).click()
  await expect(dlg.getByLabel("Number of Days")).toHaveValue("2")
  await expect(dlg.getByRole("button", { name: "Stay overnight: Yes" })).toHaveAttribute("aria-pressed", "true")
  await expect(dlg.getByLabel("Children count")).toHaveText("1")
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await expect(dlg.getByRole("button", { name: "Save Time", exact: true })).toHaveAttribute("aria-pressed", "true")
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()

  // The same results page: every chosen spot, in the order the system worked out
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  const stats = page.locator('dl[aria-label="Trip stats"]')
  await expect(page.getByRole("region", { name: "Itinerary header" })).toContainText("My Chosen Tourist Spots")
  await expect(stats).toContainText("2 Days")
  await expect(stats).toContainText("3 Places")
  await expect(stats).toContainText("Save Time") // Travel Priority in the overview
  await imagesLoaded(page)
  await shot(page, "162-h-spots-itinerary", true)

  // Mobile: the pop-up stays usable
  await page.setViewportSize({ width: 390, height: 844 })
  await page.context().clearCookies()
  await page.getByRole("button", { name: "New Plan" }).click()
  await expect(dlg.getByRole("article", { name: "Ready-Made Itinerary" }).getByRole("button", { name: /Continue/ })).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "162-i-mobile")
})

test("#162 results: How to Get There per ride, meals not in the total, Customize My Trip — move to another day, Optimize My Route, order kept", async ({ page }) => {
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Elson's Peak", "BEAT Naawan Resort", "Bolyok Spring", "Berteri Resort"])
  await fillPanels(page, { days: 2, overnight: false, meals: true, priority: "Save Money" })
  const stats = page.locator('dl[aria-label="Trip stats"]')
  await expect(stats).toContainText("Save Money")

  // Suggested meals are shown but never added to the total
  await expect(page.locator('dl[aria-label="Cost categories"]')).not.toContainText("Meals")
  await expect(page.getByLabel("Suggested meals")).toContainText("Not Included in Total")
  // One total everywhere: the overview's Estimated Cost is the Trip Cost card's Grand Total
  const grand = (await page.getByText("Grand Total (Estimated)").locator("xpath=following-sibling::p[1]").innerText()).trim()
  await expect(stats).toContainText(grand)
  await page.getByLabel("Suggested meals").scrollIntoViewIfNeeded()
  await shot(page, "162-j-meals-not-in-total")

  // How to Get There: from → to, distance, time, fare, available rides, directions, Google Maps
  await page.getByText("How to Get There").first().click()
  const how = page.getByRole("region", { name: /^How to get to / }).first()
  await expect(how).toBeVisible()
  // The ride line: type • distance • time • fare status, then numbered directions (#214)
  await expect(how.getByLabel("Travel to this stop")).toContainText(/km\s*•\s*~\d+ min\s*•\s*(₱[\d,.]+\s*\(Registered Fare\)|Fare Not Registered)/)
  await expect(how.getByRole("listitem").first()).toBeVisible()
  await expect(how.getByRole("link", { name: /View Route on Google Maps/ })).toHaveAttribute("href", /google\.com\/maps\/dir\/\?api=1&destination=[\d.]+%2C[\d.]+.*origin=[\d.]+%2C[\d.]+/)
  await expect(how).not.toContainText("₱0.00")
  await how.scrollIntoViewIfNeeded()
  await shot(page, "162-k-how-to-get-there")

  // Customize: Move to Day 2
  const order = () => page.locator('[aria-label^="More options for "]').evaluateAll((els) => els.map((e) => e.getAttribute("aria-label")!.replace("More options for ", "")))
  const day1 = await order()
  expect(day1.length).toBeGreaterThan(0)
  await page.getByRole("button", { name: `More options for ${day1[0]}` }).click()
  const moveTo2 = page.getByRole("menuitem", { name: "Move to Day 2" })
  await moveTo2.focus()
  await page.keyboard.press("Enter")
  await expect(moveTo2).toHaveCount(0)
  await expect(page.getByRole("button", { name: `More options for ${day1[0]}` })).toHaveCount(0, { timeout: 60_000 }) // left Day 1
  await expect(stats).toContainText("4 Places")
  await expect(stats).toContainText(/2 Days(?! \/)/) // no overnight stay, so no "/ 1 Night"

  // Personalize This Trip with the same spots, days and priority keeps that order (#214: editing lives there)
  const before = await order()
  const header = page.getByRole("region", { name: "Itinerary header" })
  await header.getByRole("button", { name: "Personalize This Trip" }).click()
  const dlg = page.getByRole("dialog")
  await dlg.getByRole("button", { name: /Next: Trip Details/ }).click()
  await expect(dlg.getByLabel("Number of Days")).toHaveValue("2")
  await dlg.getByRole("button", { name: "More Adults" }).click()
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await expect(dlg.getByRole("note")).toContainText("Your stop order stays as you arranged it")
  await shot(page, "162-l-customize-keeps-order")
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0, { timeout: 90_000 })
  await expect.poll(order, { timeout: 30_000 }).toEqual(before)

  // Optimize My Route with another priority lets the system re-order the route (through Personalize This Trip)
  await header.getByRole("button", { name: "Personalize This Trip" }).click()
  await expect(dlg.getByRole("switch", { name: "Optimize My Route" })).toBeChecked()
  await dlg.getByRole("button", { name: /Next: Trip Details/ }).click()
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: "Save Time", exact: true }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(stats).toContainText("Save Time", { timeout: 90_000 })
  await expect(stats).toContainText("4 Places")
  await shot(page, "162-m-optimized")
})

test("#162 guest: one free plan — previews and edits don't count; another plan asks to sign in, enforced by the server", async ({ page }) => {
  // A ready-made preview doesn't use the free plan
  await openAutomated(page)
  await page.getByRole("dialog").getByRole("button", { name: /Complete Tourism Circuit/ }).click({ timeout: 60_000 })
  const ready = page.getByRole("region", { name: "Itinerary header" })
  await expect(ready).toBeVisible({ timeout: 90_000 })
  await ready.getByRole("button", { name: /Back to Itinerary Themes/ }).click()
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Ready-Made Itinerary" })).toBeVisible({ timeout: 30_000 })
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0)

  // Finalizing the prepared plan makes it the guest's plan (#214); editing it (Personalize This Trip) is still allowed
  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await expect.poll(async () => (await page.context().cookies()).find((c) => c.name === "ln_guest_plan")?.httpOnly, { timeout: 30_000 }).toBe(true)
  await page.getByRole("button", { name: /Back to Edit/ }).first().click()
  await ready.getByRole("button", { name: "Personalize This Trip" }).click()
  const edit = page.getByRole("dialog")
  await edit.getByRole("button", { name: /Next: Trip Details/ }).click()
  await expect(edit.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await edit.getByRole("button", { name: /Next: Preferences/ }).click()
  await edit.getByRole("button", { name: "Save Time", exact: true }).click()
  await edit.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.locator('dl[aria-label="Trip stats"]')).toContainText("Save Time", { timeout: 90_000 })

  // Another plan: the sign-in pop-up, and the itinerary stays
  await ready.getByRole("button", { name: /Back to Itinerary Themes/ }).click()
  const prompt = page.getByRole("dialog")
  await expect(prompt.getByRole("heading", { name: "Ready for Another Adventure?" })).toBeVisible({ timeout: 30_000 })
  await expect(prompt).toContainText("You've already created your free itinerary!")
  await expect(prompt.getByRole("link", { name: "Sign In" })).toHaveAttribute("href", "/account/sign-in?callbackUrl=%2Fitinerary")
  await expect(prompt.getByRole("link", { name: "Create an Account" })).toHaveAttribute("href", "/account/sign-up")
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "162-n-another-plan-prompt")
  await prompt.getByRole("button", { name: "Not Now — Back to My Itinerary" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible()

  // The server enforces it: a fresh page (no client state) still can't generate a second plan
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["BEAT Naawan Resort"])
  const dlg = page.getByRole("dialog")
  await expect(dlg.getByRole("button", { name: /Next: Preferences/ })).toBeEnabled({ timeout: 90_000 })
  await dlg.getByRole("button", { name: /Next: Preferences/ }).click()
  await dlg.getByRole("button", { name: /Finalize/ }).click()
  await page.getByRole("dialog").filter({ hasText: "Finalize Your Itinerary?" }).getByRole("button", { name: "Yes, Finalize" }).click()
  await expect(page.getByRole("heading", { name: "Ready for Another Adventure?" })).toBeVisible({ timeout: 60_000 })

  // Signed out of the free plan (a new guest), generating works again — and a failed attempt above didn't change that
  await page.context().clearCookies()
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["BEAT Naawan Resort"])
  await fillPanels(page, { days: 1 })
})

test("#93 Naawan-only planning: no outside-city travel guide, Naawan starting points", async ({ page }) => {
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["BEAT Naawan Resort"])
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
  const day1 = page.locator("div.rounded-2xl.border-emerald-200").first()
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
  await expect(page.getByRole("button", { name: /Back to Itinerary Themes/ })).toBeVisible()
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
  // Trip cost: main categories, details under View Full Cost Breakdown
  const cats = page.getByRole("definition").or(page.locator('dl[aria-label="Cost categories"]'))
  await expect(page.locator('dl[aria-label="Cost categories"]').getByText("Entrance Fees")).toBeVisible()
  await expect(page.getByText("View Full Cost Breakdown")).toBeVisible()
  await expect(page.getByText("Subtotal").first()).toBeHidden()
  await page.getByText("View Full Cost Breakdown").click()
  await expect(page.getByText("Subtotal").first()).toBeVisible()
  await page.getByText("View Full Cost Breakdown").click()
  void cats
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
  test.skip(!process.env.E2E_FARE_FIXTURE, "writes a test fare — run tests/e2e/support/cleanup134.ts before and after")
  // A plan whose legs are: Bus Terminal → Berteri (Bajaj ₱24), Berteri → BEAT (reverse of BEAT → Berteri, ₱15), … → Sandys Beach Resort (none)
  // Save Money puts the priced rides first, so the unpriced one comes last
  await openPlanner(page, "Choose My Tourist Spots")
  await pickSpots(page, ["Sandys Beach Resort", "BEAT Naawan Resort", "Berteri Resort"])
  await fillPanels(page, { days: 1, priority: "Save Money" })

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
  await expect(hero.getByRole("button")).toHaveText(["Back to Itinerary Themes", "Save As", "Back to Edit", "Save Itinerary"]) // #211, #214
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
  await hero.getByRole("button", { name: /Back to Itinerary Themes/ }).click()
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Ready-Made Itinerary" })).toBeVisible({ timeout: 30_000 })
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
    await expect(dlg.getByRole("button", { name: "BEAT Naawan Resort", exact: true })).toHaveAttribute("aria-pressed", "true", { timeout: 60_000 })
    await expect(dlg.getByRole("button", { name: "Remove BEAT Naawan Resort" })).toBeVisible()
    await dlg.getByRole("button", { name: /Next: Trip Details/ }).click()
    await expect(dlg.getByLabel("Starting Point")).toHaveValue("bus-terminal") // starts at the terminal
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
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  // The terminal is the starting point, not an unknown custom location
  await expect(page.getByText(/No registered fare from your starting point/)).toHaveCount(0)
  await shot(page, "183-a-terminal-start")

  // Plan My Itinerary on BEAT starts at the terminal too: its registered ₱15 Bajaj fare prices the first ride
  await page.goto(`${BASE}/itinerary?spot=beat-naawan-resort`)
  await page.getByRole("dialog").getByRole("button", { name: /Next: Trip Details/ }).click({ timeout: 60_000 })
  await fillPanels(page, { days: 1 })
  await expect(page.getByText(/No registered fare from your starting point/)).toHaveCount(0)
  await openRides(page)
  const firstRide = page.getByLabel("Travel to this stop").first()
  await expect(firstRide).toContainText(/Bajaj\s*•.*₱15\.00 \(Registered Fare\)/)
  await firstRide.scrollIntoViewIfNeeded()
  await shot(page, "183-b-plan-from-spot-priced")
})

test("#177 Tourist Account: create account, browse, save places, save and continue plans, profile, notifications; separate from the Admin Portal", async ({ page, browser }) => {
  test.skip(!process.env.E2E_TOURIST_ACCOUNTS, "creates a tourist account — runs where the Tourist Account tables exist")
  test.setTimeout(420_000)
  const run = Date.now().toString(36)
  const email = `e2e.tourist.${run}@lakbaynaawan.test`
  const password = "Tourist2026"

  // 1. Public site → Sign In → Create Account
  await page.goto(`${BASE}/`)
  await page.locator("header").getByRole("link", { name: "Sign In" }).click()
  await page.waitForURL(/\/account\/sign-in/, { timeout: 60_000 })
  await page.getByRole("link", { name: "Create Account" }).click()
  const signUp = page.getByRole("form", { name: "Create Account" })
  await expect(signUp).toBeVisible({ timeout: 60_000 })
  await signUp.getByRole("button", { name: "Create Account" }).click()
  await expect(signUp.getByText("Enter your full name.")).toBeVisible()
  await signUp.locator("#name").fill("Juan Dela Cruz")
  await signUp.locator("#email").fill(email)
  await signUp.locator("#password").fill(password)
  await signUp.locator("#confirmPassword").fill(password)
  await shot(page, "177-a-create-account")
  await signUp.getByRole("button", { name: "Create Account" }).click()

  // 2. Dashboard: shortcuts, latest updates, upcoming events; Tourist Account navigation; no header search
  await page.waitForURL(/\/account$/, { timeout: 90_000 })
  await expect(page.getByRole("heading", { name: "Welcome back, Traveler!" })).toBeVisible({ timeout: 60_000 })
  const nav = page.getByRole("navigation", { name: "Tourist Account" }).first()
  for (const l of ["Dashboard", "My Plans", "New Itinerary", "Travel History", "Saved Places", "Tourist Spots", "Dining", "Accommodations", "Events", "Notifications"])
    await expect(nav.getByRole("link", { name: new RegExp(`^${l}`) })).toBeVisible()
  for (const s of ["My Plans", "New Itinerary", "Travel History", "Saved Places"]) await expect(page.getByRole("navigation", { name: "Shortcuts" }).getByRole("link", { name: new RegExp(s) })).toBeVisible()
  await expect(page.getByRole("region", { name: "Latest Establishment Updates" })).toBeVisible()
  await expect(page.getByRole("region", { name: "Upcoming Events in Naawan" })).toBeVisible()
  await expect(page.locator("header").getByRole("searchbox")).toHaveCount(0)
  await expect(page.locator("header").getByRole("link", { name: /Notifications, 1 unread/ })).toBeVisible() // the welcome note
  await shot(page, "177-b-dashboard")

  // 3. Tourist Spots: search above the list, category filter, save a place
  await nav.getByRole("link", { name: "Tourist Spots" }).click()
  await expect(page.getByRole("heading", { name: "Tourist Spots", level: 1 })).toBeVisible({ timeout: 60_000 })
  await page.getByRole("search").getByPlaceholder("Search tourist spots…").fill("BEAT")
  await page.getByRole("search").getByRole("button", { name: "Search" }).click()
  await expect(page).toHaveURL(/search=BEAT/)
  const beat = page.getByRole("article", { name: "BEAT Naawan Resort" })
  await expect(beat).toBeVisible({ timeout: 60_000 })
  await beat.getByRole("button", { name: "Save BEAT Naawan Resort to Saved Places" }).click()
  await expect(beat.getByRole("button", { name: "Remove BEAT Naawan Resort from Saved Places" })).toHaveAttribute("aria-pressed", "true", { timeout: 30_000 })
  await shot(page, "177-c-tourist-spots-search-save")
  // Details open inside the account
  await beat.getByRole("link", { name: "BEAT Naawan Resort" }).click()
  await page.waitForURL(/\/account\/spots\/beat-naawan-resort/, { timeout: 60_000 })
  await expect(page.getByRole("region", { name: "Travel Guide" })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("button", { name: "Saved to Saved Places" })).toBeVisible()
  await expect(page.getByRole("navigation", { name: "Tourist Account" }).first()).toBeVisible()

  // 4. Saved Places
  await nav.getByRole("link", { name: "Saved Places" }).click()
  await expect(page.getByRole("article", { name: "BEAT Naawan Resort" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "177-d-saved-places")

  // 5. Dining, Accommodations, Events: same records as the public site, search on the two lists
  await nav.getByRole("link", { name: "Dining" }).click()
  await expect(page.getByRole("search").getByPlaceholder("Search dining establishments…")).toBeVisible({ timeout: 60_000 })
  await expect(page.locator("article").first()).toBeVisible()
  await nav.getByRole("link", { name: "Accommodations" }).click()
  await expect(page.getByRole("search").getByPlaceholder("Search accommodations…")).toBeVisible({ timeout: 60_000 })
  await expect(page.locator("article").first()).toBeVisible()
  await shot(page, "177-e-accommodations")
  await nav.getByRole("link", { name: "Events" }).click()
  await expect(page.getByRole("heading", { name: "Events in Naawan" })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("search")).toHaveCount(0)

  // 6. New Itinerary → the existing planner → Save as Draft → My Plans → Continue Planning → Save Plan
  await nav.getByRole("link", { name: "New Itinerary" }).click()
  await expect(page.getByRole("article", { name: "Ready-Made Theme" })).toBeVisible({ timeout: 60_000 })
  await shot(page, "177-f-new-itinerary")
  await page.getByRole("article", { name: "Choose My Tourist Spots" }).getByRole("link", { name: /Select My Spots/ }).click()
  await page.waitForURL(/\/itinerary\?start=spots/, { timeout: 60_000 })
  await pickSpots(page, ["BEAT Naawan Resort"])
  await fillPanels(page, { days: 1 })
  await page.getByRole("button", { name: "Save Draft" }).click() // #211: Save Draft before finalizing
  const saveDialog = page.getByRole("dialog")
  await saveDialog.getByLabel("Plan name").fill(`Beach Day ${run}`)
  await saveDialog.getByRole("button", { name: "Save Draft" }).click()
  await expect(saveDialog.getByRole("heading", { name: "Saved to My Plans" })).toBeVisible({ timeout: 30_000 })
  await shot(page, "177-g-saved-as-draft")
  await saveDialog.getByRole("link", { name: "Go to My Plans" }).click()
  await page.waitForURL(/\/account\/plans/, { timeout: 60_000 })
  const draft = page.getByRole("article", { name: `Beach Day ${run}` })
  await expect(draft).toContainText("Draft")
  await expect(draft).toContainText("BEAT Naawan Resort")
  await shot(page, "177-h-my-plans")
  await draft.getByRole("link", { name: "Continue Planning" }).click()
  await page.waitForURL(/\/itinerary\?plan=/, { timeout: 60_000 })
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 }) // reopened where it was left
  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  await page.getByRole("dialog").getByRole("button", { name: "Yes, Finalize" }).click()
  await page.getByRole("button", { name: "Save Itinerary" }).click() // #211: Save Itinerary after finalizing
  await page.getByRole("dialog").getByRole("button", { name: "Save Itinerary" }).click()
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Saved to My Plans" })).toBeVisible({ timeout: 30_000 })
  await page.goto(`${BASE}/account/plans?show=saved`)
  await expect(page.getByRole("article", { name: `Beach Day ${run}` })).toContainText("Saved", { timeout: 60_000 })
  await expect(page.getByRole("link", { name: "Drafts (0)" })).toBeVisible() // updated, not duplicated

  // 7. My Profile: personal information and password
  await page.goto(`${BASE}/account/profile`)
  const info = page.getByRole("form", { name: "Personal information" })
  await info.locator("#phone").fill("0912 345 6789")
  await info.getByRole("button", { name: "Save Changes" }).click()
  await expect(info.getByText("Profile updated.")).toBeVisible({ timeout: 30_000 })
  const pw = page.getByRole("form", { name: "Change password" })
  await pw.locator("#currentPassword").fill(password)
  await pw.locator("#newPassword").fill("Tourist2027")
  await pw.locator("#confirmPassword").fill("Tourist2027")
  await pw.getByRole("button", { name: /Update Password|Change Password/ }).click()
  await expect(pw.getByText(/Password updated/)).toBeVisible({ timeout: 30_000 })
  await shot(page, "177-i-my-profile")

  // 8. Notifications: welcome note, open, mark all as read
  await page.goto(`${BASE}/account/notifications`)
  const notes = page.locator("[data-notification]")
  await expect(notes.filter({ hasText: "Welcome to LakbayNaawan!" })).toHaveCount(1, { timeout: 60_000 })
  await shot(page, "177-j-notifications")
  await page.getByRole("button", { name: "Mark All as Read" }).click()
  await expect(page.locator('[data-notification="unread"]')).toHaveCount(0, { timeout: 30_000 })
  await expect(page.locator("header").getByRole("link", { name: "Notifications", exact: true })).toBeVisible()

  // 9. Separate accounts: a tourist can't use the Admin Portal; staff can't use the Tourist Account sign-in
  const ctx = await browser.newContext()
  const p2 = await ctx.newPage()
  await p2.goto(`${BASE}/admin/login`)
  await p2.locator('input[type="email"]').first().fill(email)
  await p2.locator('input[type="password"]').first().fill("Tourist2027")
  await p2.locator('button[type="submit"]').first().click()
  await expect(p2.getByText(/Invalid email or password/)).toBeVisible({ timeout: 60_000 })
  await p2.goto(`${BASE}/account/sign-in`)
  const staffTry = p2.getByRole("form", { name: "Sign in" })
  await staffTry.locator("#email").fill(process.env.E2E_ADMIN_EMAIL ?? "admin@lakbaynaawan.ph")
  await staffTry.locator("#password").fill(process.env.E2E_ADMIN_PASSWORD ?? "Admin123!")
  await staffTry.getByRole("button", { name: "Sign In" }).click()
  await expect(staffTry.getByRole("alert")).toContainText("Admin and manager accounts sign in on the Admin Portal", { timeout: 60_000 })
  await p2.goto(`${BASE}/account`)
  await expect(p2).toHaveURL(/\/account\/sign-in/)
  await ctx.close()

  // 10. Signed out: the public site still works and shows Sign In
  await touristMenu(page, "Sign Out")
  await page.waitForURL(`${BASE}/`, { timeout: 60_000 })
  await expect(page.locator("header").getByRole("link", { name: "Sign In" })).toBeVisible({ timeout: 60_000 })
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
  await expect(group).toHaveAttribute("aria-expanded", "true")
  for (const l of ["Transport Fare Routes", "Itinerary Themes"]) await expect(nav.getByRole("link", { name: l })).toBeVisible()
  await shot(page, "160-a-sidebar")

  // Things to Do opens the existing category list directly; Events opens the events page
  await nav.getByRole("link", { name: "Things to Do", exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/activities$/, { timeout: 60_000 })
  await expect(page.getByRole("table")).toBeVisible({ timeout: 60_000 })
  await expect(nav.getByRole("link", { name: "Things to Do", exact: true })).toHaveAttribute("aria-current", "page")
  await shot(page, "160-b-things-to-do")
  await nav.getByRole("link", { name: "Events", exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/events-ads$/, { timeout: 60_000 })
  await expect(nav.getByRole("link", { name: "Events", exact: true })).toHaveAttribute("aria-current", "page")
  await page.goto(`${BASE}/admin/transport-routes`)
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
  // The live event: Naawan Christmas Lighting Ceremony & Fireworks Display (Sightseeing)
  await page.goto(`${BASE}/`)
  await page.getByRole("navigation", { name: "Main navigation" }).or(page.locator("header nav").first()).getByRole("link", { name: "Events", exact: true }).first().click()
  await expect(page).toHaveURL(/\/events$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Eventsin Naawan")
  // (its title is typed in Unicode bold letters, so match by its category)
  const card = page.locator('a[href^="/events/"]').filter({ hasText: "Sightseeing" }).first()
  await expect(card).toBeVisible({ timeout: 60_000 })
  await expect(card.getByText("Sightseeing", { exact: true })).toBeVisible() // category as a label
  await expect(card).toContainText(/November|December/)
  await imagesLoaded(page)
  await shot(page, "158-a-events-page")

  // Opens its own details, not the Sightseeing activity page
  await card.click()
  await expect(page).toHaveURL(/\/events\/[^/]+$/, { timeout: 60_000 })
  await expect(page).not.toHaveURL(/sightseeing/)
  const details = page.getByRole("article", { name: "Event details" })
  await expect(details.getByText("When")).toBeVisible()
  await expect(details.getByText("Sightseeing", { exact: true })).toBeVisible()
  await expect(page.getByRole("link", { name: "Back to Events" })).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "158-b-event-details")
  const eventUrl = page.url()

  // (The Activities page that also listed events was removed by #161; /activities now opens Events)
  expect(eventUrl).toMatch(/\/events\//)
  // An unknown event shows the not-found page (status stays 200 while a page streams, as elsewhere)
  await page.goto(`${BASE}/events/does-not-exist`)
  await expect(page.getByText("Page Not Found")).toBeVisible({ timeout: 60_000 })
})

test("#161 Things to Do: renamed everywhere; no public Activities directory, old links redirect; Festival isn't a Thing to Do", async ({ page }) => {
  // Public: no Activities in the navigation; old links don't break
  await page.goto(`${BASE}/`)
  await expect(page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Activities" })).toHaveCount(0, { timeout: 60_000 })
  await expect(page.getByRole("navigation", { name: "Quick navigation" }).getByRole("link", { name: "Activities" })).toHaveCount(0)
  await page.goto(`${BASE}/activities`)
  await expect(page).toHaveURL(/\/events$/, { timeout: 60_000 })
  await page.goto(`${BASE}/activities/swimming`)
  await expect(page).toHaveURL(/\/destinations$/, { timeout: 60_000 })
  await expect(page.getByText("Page Not Found")).toHaveCount(0)

  // Tourist Spot Details: Things to Do tab and section, only this spot's, View Details kept
  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  await expect(page.getByRole("link", { name: "Things to Do", exact: true }).first()).toBeVisible({ timeout: 60_000 })
  const section = page.getByRole("heading", { name: "Things to Do" })
  await section.scrollIntoViewIfNeeded()
  await expect(page.getByText("Activities Offered")).toHaveCount(0)
  await expect(page.getByText("View Details").first()).toBeVisible()
  await shot(page, "161-a-tourist-spot-things-to-do")
  await page.getByRole("link", { name: "Swimming at BEAT Naawan Resort" }).click()
  await expect(page.getByRole("link", { name: "Back to BEAT Naawan Resort" })).toBeVisible({ timeout: 60_000 })
  await page.getByRole("link", { name: "Back to BEAT Naawan Resort" }).click()
  await expect(page).toHaveURL(/\/destinations\/beat-naawan-resort#things-to-do$/, { timeout: 60_000 })

  // Admin: Things to Do opens the category table directly; Add Category; Festival is inactive
  await adminLogin(page)
  await page.goto(`${BASE}/admin/activities`)
  await expect(page.getByRole("heading", { level: 1, name: "Things to Do" })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("link", { name: "Add Category" })).toBeVisible()
  await expect(page.getByRole("link", { name: /Add Activity/ })).toHaveCount(0)
  await expect(page.getByRole("table")).toBeVisible()
  if (process.env.E2E_FESTIVAL_MIGRATED) await expect(page.getByRole("row").filter({ hasText: "Festival" })).toContainText("Inactive")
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
    "/events", "/map", "/itinerary", "/register", "/review/beat-naawan-resort", "/visit/beat-naawan-resort", "/activities/swimming/beat-naawan-resort", "/about", "/contact"]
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
  for (const h of ["Category", "Status", "Featured", "Manager"]) await expect(table.getByRole("columnheader", { name: h })).toHaveCount(1)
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
  await expect(dialog.getByRole("heading", { name: "Add Event" })).toBeVisible()
  const d = await dialog.boundingBox()
  expect(d!.y).toBeGreaterThanOrEqual(0)
  expect(d!.y + d!.height).toBeLessThanOrEqual(640 + 1)
  expect(d!.x).toBeGreaterThanOrEqual(0)
  expect(d!.x + d!.width).toBeLessThanOrEqual(375 + 1)
  const save = dialog.getByRole("button", { name: "Save" })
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

  // 1. Homepage: Share Your Feedback, directly above the footer; no sign-in; not empty
  await page.goto(`${BASE}/`)
  const section = page.getByRole("region", { name: "Share Your Feedback" })
  await section.scrollIntoViewIfNeeded()
  await expect(section.getByRole("heading", { name: "Share Your Feedback" })).toBeVisible({ timeout: 60_000 })
  await expect(section.getByText("Help us improve Naawan Tourism. We'd love to hear your thoughts and suggestions.")).toBeVisible()
  await expect(section.getByText("Your feedback will only be viewed by Naawan Tourism administrators.")).toBeVisible()
  const [s, f] = await Promise.all([section.boundingBox(), page.locator("footer").first().boundingBox()])
  expect(s!.y + s!.height).toBeLessThanOrEqual(f!.y + 1) // above the footer
  await section.getByRole("button", { name: "Submit Feedback" }).click()
  await expect(section.getByRole("alert")).toHaveText("Please write your feedback first.")
  await section.getByPlaceholder("Write your feedback or suggestions here...").fill(tourism)
  await expect(section.getByRole("alert")).toHaveCount(0) // typing clears the message
  await shot(page, "165-a-share-your-feedback")
  await section.getByRole("button", { name: "Submit Feedback" }).click()
  await expect(section.getByRole("status")).toContainText("Thank you for your feedback!", { timeout: 60_000 })
  await expect(page.getByText(tourism)).toHaveCount(0) // never shown publicly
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
  await page.locator("#address").fill("Brgy. Poblacion, Naawan, Misamis Oriental")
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
  const card = page.getByRole("region", { name: "Review QR Code" })
  await expect(card.getByRole("img", { name: /Review QR code for/ })).toBeVisible()
  const reviewUrl = (await card.locator("p.break-all").textContent())!.trim()
  expect(reviewUrl).toMatch(/\/dining\/review\/[0-9a-f]{32}$/)
  const download = await page.request.get(await card.getByRole("link", { name: /Download QR/ }).getAttribute("href").then((h) => `${BASE}${h}`))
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
test("#19 admin activities: official fields only, Offered At, no spot linking in destinations", async ({ page }) => {
  test.skip(!process.env.E2E_FIXTURES, "writes a test activity — evidence runs only")
  const name = `E2E Kayaking ${Date.now()} (delete me)`
  await adminLogin(page)
  await page.goto(`${BASE}/admin/activities`)
  await expect(page.getByRole("cell", { name: "Swimming", exact: true })).toBeVisible()
  await shot(page, "19-a-official-activities")

  await page.goto(`${BASE}/admin/activities/new`)
  for (const removed of ["Slug", "Price", "Schedule", "Associated Destination"]) {
    await expect(page.getByText(removed, { exact: false }).first()).toHaveCount(0)
  }
  await page.locator("#name").fill(name)
  await page.getByRole("radio", { name: "Boating / Island hopping" }).click()
  await page.locator("#coverInput").setInputFiles(`${process.env.E2E_FIXTURES}/photo-1.jpg`)
  await expect(page.getByRole("img", { name: "Activity cover" })).toBeVisible({ timeout: 30_000 })
  await page.locator("#description").fill("Paddling along the coast.")
  await shot(page, "19-b-add-activity-form")
  await page.getByRole("button", { name: "Create Category" }).click()
  await expect(page.getByText("Category created!")).toBeVisible()

  await page.goto(`${BASE}/admin/activities`)
  const row = page.getByRole("row", { name: new RegExp(name.replace(/[()]/g, "\\$&")) })
  await expect(row.getByText("0 destinations")).toBeVisible()

  await page.goto(`${BASE}/admin/activities`)
  await page.getByRole("row", { name: /Swimming/ }).first().getByRole("button").last().click()
  await page.getByRole("menuitem", { name: /Edit/ }).click()
  await expect(page.getByRole("heading", { name: /Offered At \(\d+\)/ })).toBeVisible({ timeout: 60_000 })
  await page.getByRole("heading", { name: /Offered At/ }).scrollIntoViewIfNeeded()
  await shot(page, "19-c-swimming-offered-at")

  await page.goto(`${BASE}/admin/destinations`)
  await page.getByRole("button", { name: "Actions" }).first().click()
  await page.getByRole("menuitem", { name: "Edit" }).click()
  await page.waitForURL(/\/admin\/destinations\/[^/]+\/edit/)
  await page.getByRole("tab", { name: /Amenities/ }).click()
  await expect(page.getByText(/Things to Do are added by the destination/)).toBeVisible()
  await page.getByText(/Things to Do are added by the destination/).scrollIntoViewIfNeeded()
  await shot(page, "19-d-destination-form-note")
})

// Throwaway manager + hidden spot (created/deleted by the evidence run).
test("#20 manager Activities Offered: pick official activity, own photo, edit, remove", async ({ page }) => {
  const email = process.env.E2E_SPOT_MANAGER_EMAIL
  test.skip(!email || !process.env.E2E_FIXTURES, "needs the throwaway spot manager")
  await page.goto(`${BASE}/admin/login`)
  await page.locator("#email").fill(email!)
  await page.locator("#password").fill(process.env.E2E_SPOT_MANAGER_PASSWORD!)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL(/\/manager/, { timeout: 60_000 })

  await page.getByRole("link", { name: "Things to Do Offered" }).click() // #161
  await expect(page.getByRole("heading", { name: "Things to Do Offered" })).toBeVisible()
  await page.getByRole("button", { name: "Add Thing to Do" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("radio", { name: "Swimming" })).toBeVisible()
  await expect(dialog.getByText("Only the Tourism Office can add new categories.")).toBeVisible() // #161
  await dialog.getByRole("radio", { name: "Swimming" }).click()
  // #46: several photos + the activity detail fields
  await dialog.locator("#offeringPhotos").setInputFiles([`${process.env.E2E_FIXTURES}/photo-1.jpg`, `${process.env.E2E_FIXTURES}/photo-2.png`])
  await expect(dialog.getByRole("img", { name: /Swimming photo \d/ })).toHaveCount(2, { timeout: 30_000 })
  await dialog.locator("#of-description").fill("Calm cove for swimming, lifeguard on weekends.")
  await dialog.locator("#of-whatToExpect").fill("Shallow, clear water and a sandy shore.")
  await dialog.locator("#of-suitableFor").fill("Families, Friends, All Ages")
  await dialog.locator("#of-bestTimeToVisit").fill("Morning – Late Afternoon")
  await dialog.locator("#of-whatToBring").fill("Swimwear, towel, sunscreen")
  await dialog.locator("#of-accessInfo").fill("Included in the entrance fee")
  await dialog.locator("#of-safetyReminders").fill("Swim only in the marked area.")
  await expect(dialog.getByText("27/200")).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "20-a-add-activity-offered")
  await dialog.getByRole("button", { name: "Add Thing to Do" }).click()
  await expect(dialog).toBeHidden({ timeout: 60_000 })

  // second one without a photo, then mark it inactive
  await page.getByRole("button", { name: "Add Thing to Do" }).click()
  await expect(page.getByRole("dialog").getByRole("radio", { name: "Swimming" })).toHaveCount(0) // already offered
  await page.getByRole("dialog").getByRole("radio", { name: "Picnic" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Add Thing to Do" }).click()
  await expect(page.getByRole("dialog")).toBeHidden({ timeout: 60_000 })
  const picnic = page.locator("div.rounded-2xl", { has: page.getByRole("heading", { name: "Picnic" }) })
  await picnic.getByRole("button", { name: "Edit" }).click()
  await page.getByRole("dialog").getByRole("radio", { name: "Inactive" }).check()
  await page.getByRole("dialog").getByRole("button", { name: "Save Changes" }).click()
  await expect(picnic.getByText("Inactive")).toBeVisible({ timeout: 60_000 })
  await shot(page, "20-b-offerings-list")

  // #46: Edit mode — activity type locked, saved details come back
  await page.locator("div.rounded-2xl", { has: page.getByRole("heading", { name: "Swimming" }) }).getByRole("button", { name: "Edit" }).click()
  const edit = page.getByRole("dialog")
  await expect(edit.getByText("Thing to Do Category: Swimming")).toBeVisible()
  await expect(edit.getByText("You cannot change the category.", { exact: false })).toBeVisible() // #161
  await expect(edit.locator("#of-whatToBring")).toHaveValue("Swimwear, towel, sunscreen")
  await expect(edit.getByRole("img", { name: /Swimming photo \d/ })).toHaveCount(2)
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "46-edit-activity-offered")
  await edit.getByRole("button", { name: "Cancel" }).click()

  await picnic.getByRole("button", { name: "Remove Picnic" }).click()
  await confirmPanel(page, "Remove")
  await expect(page.getByRole("heading", { name: "Picnic" })).toHaveCount(0, { timeout: 60_000 })

  // The admin sees it under Swimming → Offered At
  await page.context().clearCookies()
  await adminLogin(page)
  await page.goto(`${BASE}/admin/activities`)
  await page.getByRole("row", { name: /Swimming/ }).first().getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: /Edit/ }).click()
  await expect(page.getByRole("link", { name: "Test Cove (E2E delete me)" })).toBeVisible()
  await page.getByRole("heading", { name: /Offered At/ }).scrollIntoViewIfNeeded()
  await shot(page, "20-c-admin-offered-at")
})

test("#21 public Things to Do: on each tourist spot, each opens its details", async ({ page }) => {
  await page.goto(`${BASE}/destinations/beat-naawan-resort`)
  await expect(page.getByRole("heading", { name: "Things to Do" })).toBeVisible({ timeout: 60_000 }) // #161 (was Activities Offered)
  await page.getByRole("heading", { name: "Things to Do" }).scrollIntoViewIfNeeded()
  await shot(page, "21-c-destination-things-to-do")
  // #47: the card opens the full "Swimming at BEAT Naawan Resort" page (no popup)
  await page.getByRole("link", { name: "Swimming at BEAT Naawan Resort" }).click()
  await expect(page).toHaveURL(/\/activities\/swimming\/beat-naawan-resort$/, { timeout: 60_000 })
})
test("#47 activity details page: Swimming at BEAT Naawan Resort", async ({ page }) => {
  await page.goto(`${BASE}/activities/swimming/beat-naawan-resort`)
  await expect(page.getByRole("heading", { level: 1, name: "Swimming" })).toBeVisible({ timeout: 60_000 })
  await expect(page.getByRole("link", { name: "Back to BEAT Naawan Resort" })).toBeVisible() // #87 Back button; #161: back to the tourist spot
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveCount(0)
  await expect(page.getByText("at BEAT Naawan Resort").first()).toBeVisible()
  for (const h of ["About This Activity", "What to Expect", "Suitable For", "Best Time to Visit", "What to Bring", "Safety Reminders", "Location & Contact"])
    await expect(page.getByRole("heading", { name: h, exact: true })).toBeVisible()
  await expect(page.getByText("Clean swimming pools, exciting water slides")).toBeVisible()
  await expect(page.getByRole("link", { name: "View on Google Maps" })).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "47-a-details-top")

  const others = page.getByRole("region", { name: "Other tourist spots offering Swimming" })
  await others.scrollIntoViewIfNeeded()
  await expect(others.getByRole("link", { name: "View All" })).toBeVisible()
  await expect(others.getByRole("link", { name: "BEAT Naawan Resort" })).toHaveCount(0)
  await imagesLoaded(page)
  await shot(page, "47-b-details-full", true)

  await page.getByRole("link", { name: "View Destination" }).first().click()
  await expect(page).toHaveURL(/\/destinations\/beat-naawan-resort$/, { timeout: 60_000 })
  const offered = page.getByRole("heading", { name: "Things to Do" })
  await offered.scrollIntoViewIfNeeded()
  await imagesLoaded(page)
  await shot(page, "47-c-destination-activity-cards")
  await page.getByRole("link", { name: "Swimming at BEAT Naawan Resort" }).click()
  await expect(page.getByRole("heading", { level: 1, name: "Swimming" })).toBeVisible({ timeout: 60_000 })
})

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
    { url: "/dining", region: "Dining in Naawan", script: "Naawan", nav: "Meal and cuisine filters", shot: "90-b-dining" },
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
  const chips = page.getByRole("navigation", { name: "Meal and cuisine filters" })
  for (const c of ["All", "Breakfast", "Lunch", "Dinner"]) await expect(chips.getByRole("link", { name: c, exact: true })).toBeVisible()
  await expect(page.getByText(/\d+ dining establishments? in Naawan/)).toBeVisible()
  const card = page.getByRole("article").first()
  await expect(card.getByText(/per person/)).toBeVisible()
  // The contact actions are kept (v2 §9.2)
  await expect(page.getByRole("link", { name: "View on Map" }).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "Facebook Page" }).first()).toBeVisible()
  await expect(page.getByRole("link", { name: "Call" }).first()).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "55-a-dining")

  await chips.getByRole("link", { name: "Breakfast", exact: true }).click()
  await expect(page).toHaveURL(/meal=BREAKFAST/)
  await expect(chips.getByRole("link", { name: "Breakfast", exact: true })).toHaveAttribute("aria-current", "page")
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
  const quick = page.getByRole("navigation", { name: "Quick navigation" })
  // #161: Activities left the quick navigation; Events (#158) is there
  await expect(quick.getByRole("link")).toHaveText(["Tourist Spots", "Dining", "Accommodation", "Events", "Itinerary"])
  await expect(quick.getByRole("link", { name: "Events" }).locator("svg")).toHaveCount(1)
  await quick.scrollIntoViewIfNeeded()
  await shot(page, "139-a-quick-nav")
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

test("#137 Thing to Do details: title-only cover (View Destination removed in #190)", async ({ page }) => {
  // #161: the Activities directory and its pages are gone; this details page stays (View Details)
  await page.goto(`${BASE}/activities/boating/beat-naawan-resort`)
  await expect(page).toHaveURL(/\/activities\/boating\/beat-naawan-resort$/, { timeout: 60_000 })
  const cover = page.getByRole("region", { name: "Boating at BEAT Naawan Resort cover" })
  await expect(cover.getByRole("heading", { level: 1 })).toHaveText("Boating", { timeout: 60_000 })
  await expect(cover.getByText("at BEAT Naawan Resort")).toBeVisible()
  await expect(cover.getByText("Brgy. Maputi, Naawan, Misamis Oriental")).toBeVisible()
  await expect(cover.getByRole("link", { name: "Back to BEAT Naawan Resort" })).toBeVisible() // #161
  await expect(cover.getByRole("link", { name: "View Destination" })).toHaveCount(0) // #190: Back is the only navigation
  await expect(page.getByRole("region", { name: "About this activity" }).locator("svg")).toHaveCount(0)
  await expect(page.getByRole("complementary", { name: "Location and contact" }).getByRole("heading", { name: "Location & Contact" })).toBeVisible()
  await imagesLoaded(page)
  await shot(page, "137-c-boating-at-beat")
  await shot(page, "137-d-boating-at-beat-full", true)

  // Many photos: thumbnails, and still no View Destination (#190)
  await page.goto(`${BASE}/activities/swimming/beat-naawan-resort`)
  const swim = page.getByRole("region", { name: "Swimming at BEAT Naawan Resort cover" })
  await expect(swim.getByRole("list", { name: "Photos" })).toBeVisible({ timeout: 60_000 })
  await expect(swim.getByRole("link", { name: "View Destination" })).toHaveCount(0)
  await imagesLoaded(page)
  await shot(page, "137-e-swimming-at-beat")

  // Back to BEAT Naawan Resort is how to get to the destination now (#190)
  await page.goto(`${BASE}/activities/boating/beat-naawan-resort`)
  await page.getByRole("region", { name: "Boating at BEAT Naawan Resort cover" }).getByRole("link", { name: "Back to BEAT Naawan Resort" }).click()
  await expect(page).toHaveURL(/\/destinations\/beat-naawan-resort/, { timeout: 60_000 })

})

test("#136 Notifications: stale ones removed, no duplicates, specific links, unread badge and state, per-user", async ({ page }) => {
  test.skip(!process.env.E2E_NOTIF_FIXTURE, "needs tests/e2e/support/fixture136.ts create (SMTP_HOST= to skip email)")
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const bell = page.locator("header").getByRole("link", { name: /unread notifications|^Notifications$/ })
  await expect(bell.getByTestId("unread-badge")).toBeVisible({ timeout: 60_000 })
  await shot(page, "136-a-bell-badge")

  await bell.click()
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
  const times = await list.locator("p.text-xs").allTextContents()
  const parsed = times.map((t) => Date.parse(t.replace(",", "")))
  expect(parsed.every((t, i) => i === 0 || !(t > parsed[i - 1]))).toBe(true)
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

test("#58 Home page: stats card, featured destinations, 3 steps, Explore Naawan, closing banner", async ({ page }) => {
  await page.goto(`${BASE}/`)
  // The hero/cover is unchanged
  await expect(page.getByPlaceholder("Where do you want to go?")).toBeVisible()
  const stats = page.getByRole("region", { name: "Naawan in numbers" })
  for (const l of ["Destinations", "Total Visitors", "Itineraries Made", "Avg. Rating"]) await expect(stats.getByText(l, { exact: true })).toBeVisible()
  const featured = page.getByRole("region", { name: "Featured Destinations" })
  await expect(featured.getByRole("article")).toHaveCount(4)
  await expect(featured.getByRole("link", { name: /View All Destinations/ })).toBeVisible()
  await expect(page.getByRole("region", { name: "Plan Your Visit in 3 Simple Steps" }).getByRole("listitem")).toHaveCount(3)
  const explore = page.getByRole("region", { name: "Explore Naawan" })
  for (const l of ["Dining", "Accommodation", "Events", "Map", "Itinerary"]) await expect(explore.getByRole("link", { name: new RegExp(`^${l}`) })).toBeVisible()
  await expect(page.getByRole("region", { name: "Discover the Beauty of Naawan" }).getByRole("link", { name: /Start Exploring/ })).toBeVisible()
  await imagesLoaded(page)
  await stats.evaluate((el) => el.scrollIntoView({ block: "start" }))
  await page.mouse.wheel(0, -140)
  await page.waitForTimeout(300)
  await shot(page, "58-a-stats-featured")
  await shot(page, "58-b-home-full", true)
  await explore.scrollIntoViewIfNeeded()
  await page.waitForTimeout(300)
  await shot(page, "58-c-explore-and-banner")

  await explore.getByRole("link", { name: /^Activities/ }).click()
  await expect(page).toHaveURL(/\/activities$/, { timeout: 60_000 })
})

// Creates and deletes an "E2E Fiesta (delete me)" event ad.
test("#102 Events Ads: renamed, direct image upload with preview, replace/remove", async ({ page }) => {
  const fx = process.env.E2E_FIXTURES
  test.skip(!fx, "uploads an image — evidence runs only")
  await adminLogin(page)
  await page.goto(`${BASE}/admin/activity-ads`) // old link redirects
  await expect(page).toHaveURL(/\/admin\/events-ads$/, { timeout: 60_000 })
  await expect(page.getByRole("heading", { name: "Events", level: 1 })).toBeVisible() // #158
  await expect(page.locator("aside nav").getByRole("link", { name: "Events", exact: true })).toBeVisible() // #160
  await expect(page.getByText(/Activity Ads|Activity Advertisements/)).toHaveCount(0)

  await page.getByRole("button", { name: /^Add Event$/ }).first().click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("heading", { name: "Add Event" })).toBeVisible()
  await expect(dialog.getByText("Image URL")).toHaveCount(0)
  await dialog.locator("#ad-title").fill("E2E Fiesta (delete me)")
  await dialog.locator("#ad-image").setInputFiles(`${fx}/photo-1.jpg`)
  await expect(dialog.getByRole("img", { name: "Event image preview" })).toBeVisible({ timeout: 30_000 })
  await expect(dialog.getByText("Replace Image")).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Remove Image" })).toBeVisible()
  await dialog.locator("#ad-desc").fill("Automated test ad — safe to delete.")
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "102-a-add-event-ad-upload")
  await dialog.getByRole("button", { name: "Save" }).click()
  await expect(dialog).toBeHidden({ timeout: 30_000 })
  const card = page.locator("div.rounded-2xl", { hasText: "E2E Fiesta (delete me)" })
  await expect(card.getByRole("img", { name: "E2E Fiesta (delete me)" })).toBeVisible()
  await shot(page, "102-b-events-ads-list")

  await card.getByRole("button").last().click()
  await shot(page, "88-a-delete-confirmation-panel")
  await confirmPanel(page, "Delete Event") // #158 rename
  await expect(page.getByText("E2E Fiesta (delete me)")).toHaveCount(0, { timeout: 30_000 })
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

test("#89 Home: stats without icons, visible quick links, spacing below the hero", async ({ page }) => {
  await page.goto(`${BASE}/`)
  const stats = page.getByRole("region", { name: "Naawan in numbers" })
  for (const l of ["Destinations", "Total Visitors", "Itineraries Made", "Avg. Rating"]) await expect(stats.getByText(l, { exact: true })).toBeVisible()
  await expect(stats.locator("svg")).toHaveCount(0)
  for (const l of ["Tourist Spots", "Dining", "Accommodation", "Events", "Itinerary"]) await expect(page.getByRole("navigation", { name: "Quick navigation" }).getByRole("link", { name: l, exact: true }).locator("svg")).toHaveCount(1)
  await shot(page, "89-a-home-hero")
  await stats.evaluate((el) => el.scrollIntoView({ block: "center" }))
  await page.waitForTimeout(400)
  await shot(page, "89-b-home-stats")
})

test("#88 confirmation panel: Cancel changes nothing; unsaved form changes ask before leaving", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin/activities`)
  const row = page.getByRole("row", { name: /Swimming/ }).first()
  await row.getByRole("button", { name: "Actions" }).click()
  await page.getByRole("menuitem", { name: /Deactivate/ }).click()
  const panel = page.getByRole("dialog")
  await expect(panel.getByText("Deactivate this activity?")).toBeVisible()
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"))
  await shot(page, "88-b-deactivate-confirmation")
  await panel.getByRole("button", { name: "Cancel" }).click()
  await expect(panel).toBeHidden()
  await page.reload()
  await expect(page.getByRole("row", { name: /Swimming/ }).first().getByText("Active", { exact: true })).toBeVisible() // unchanged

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
    { url: "/activities/swimming/beat-naawan-resort", name: "Swimming at BEAT Naawan Resort", back: "Back to Swimming", tabs: "Activity sections", shot: "91-d-activity" },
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
  const viewer = page.getByRole("dialog", { name: "Image lightbox" })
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
  await expect(page.locator("footer").getByRole("link", { name: "Tourist Spots", exact: true })).toBeVisible()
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
  await expect(page.locator("header").getByRole("link", { name: /Notifications|unread notifications/ })).toBeVisible()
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
  await expect(qr.getByText("Visitor Check-In QR")).toBeVisible({ timeout: 60_000 })
  await expect(qr.getByRole("region", { name: "Review QR Code" })).toBeVisible()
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
  await expect(dqr.getByRole("region", { name: "Review QR Code" })).toBeVisible({ timeout: 60_000 })
  await expect(dqr.getByText("Visitor Check-In QR")).toHaveCount(0)
  await dqr.scrollIntoViewIfNeeded()
  await shot(page, "125-b-dining-qr-section")
})

test("#117/#118 public navbar: text-only, bold, active highlight, Accommodation; minimal home quick navigation", async ({ page }) => {
  await page.goto(`${BASE}/`)
  const quick = page.getByRole("navigation", { name: "Quick navigation" })
  await expect(quick.getByRole("link")).toHaveText(["Tourist Spots", "Dining", "Accommodation", "Events", "Itinerary"]) // #139
  // White outline icons straight on the photo — no white boxes behind them
  await expect(quick.locator(".bg-white\\/90, .rounded-2xl")).toHaveCount(0)
  await quick.scrollIntoViewIfNeeded()
  await shot(page, "118-a-home-quick-nav")

  const nav = page.getByRole("navigation", { name: "Main navigation" })
  await expect(nav.getByRole("link")).toHaveText(["Tourist Spots", "Dining", "Accommodation", "Events", "Map", "Itinerary"])
  await expect(nav.locator("svg")).toHaveCount(0) // no icons on the items
  await expect(page.locator("header").getByRole("link", { name: "Register" }).locator("svg")).toHaveCount(1) // Register keeps its icon
  const pages = [
    { url: "/destinations", item: "Tourist Spots" },
    { url: "/dining", item: "Dining" },
    { url: "/accommodations", item: "Accommodation" },
    { url: "/events", item: "Events" },
    { url: "/map", item: "Map" },
    { url: "/itinerary", item: "Itinerary" },
    { url: "/destinations/beat-naawan-resort", item: "Tourist Spots" }, // stays active on its detail pages
  ]
  for (const p of pages) {
    await page.goto(`${BASE}${p.url}`)
    const active = nav.locator('[aria-current="page"]')
    await expect(active).toHaveCount(1, { timeout: 60_000 })
    await expect(active).toHaveText(p.item)
    await expect(active).toHaveClass(/bg-emerald-50/)
    await expect(active).toHaveClass(/font-bold/)
    await page.locator("header").screenshot({ path: `${OUT}/117-${p.url.replace(/\//g, "_")}.png` })
  }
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
    await expect(page.getByRole("region", { name: t })).toBeVisible()
  await expect(page.getByText(/function hall/i)).toHaveCount(0)

  await page.locator("#name").fill(name)
  await page.locator("#shortDesc").fill("Automated end-to-end test listing")
  await page.locator("#description").fill("Automated end-to-end test accommodation — safe to delete.")
  await page.locator("#address").fill("Brgy. Poblacion, Naawan, Misamis Oriental")
  await page.locator("#barangay").fill("Poblacion")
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
  await expect(chips.getByRole("link", { name: "Budget Friendly" })).toBeVisible()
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
  await page.locator("#address").fill("Brgy. Poblacion, Naawan, Misamis Oriental")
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
  const reviewUrl = (await card.locator("p.break-all").textContent())!.trim()
  // #99: BEAT's accommodation is part of the tourist spot, so it shares that place's one Review QR
  expect(reviewUrl).toMatch(/\/review\/beat-naawan-resort$/)
  await expect(card.getByRole("list", { name: "Available services" })).toContainText("Accommodation")
  const png = await page.request.get(`${BASE}${await card.getByRole("link", { name: /Download QR/ }).getAttribute("href")}`)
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
  await expect(card.getByRole("button", { name: /Preview & Print/ })).toBeVisible()
  await card.scrollIntoViewIfNeeded()
  await shot(page, "99-a-review-qr-services")
  const [preview] = await Promise.all([page.waitForEvent("popup"), card.getByRole("button", { name: /Preview & Print/ }).click()])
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

test("#53 admin sidebar: all groups expanded and collapsible, active highlight; dashboard cards", async ({ page }) => {
  await adminLogin(page)
  await page.goto(`${BASE}/admin`)
  const nav = page.locator("aside nav")
  for (const g of ["Establishments", "Itinerary Management", "Visitors & Reviews", "Reports", "System"]) {
    await expect(nav.getByRole("button", { name: new RegExp(`^${g.replace("&", "\\&")}`) })).toBeVisible()
  }
  // Like the concept: every group is expanded
  await expect(nav.getByRole("link", { name: /^Applications/ })).toBeVisible()
  await expect(nav.getByRole("link", { name: "Things to Do", exact: true })).toBeVisible()
  await expect(nav.getByRole("link", { name: "Audit Logs" })).toBeVisible()
  // The simplified dashboard (#245)
  await expect(page.getByRole("region", { name: "Visitor Trends" })).toBeVisible()
  await page.waitForTimeout(1200)
  await shot(page, "53-a-dashboard-sidebar")
  await shot(page, "53-a2-dashboard-full", true)

  // Each group collapses on its own; the others stay open
  await nav.getByRole("button", { name: /^Itinerary Management/ }).click()
  await expect(nav.getByRole("link", { name: "Transport Fare Routes" })).toHaveCount(0)
  await expect(nav.getByRole("link", { name: /^Applications/ })).toBeVisible()
  await nav.getByRole("button", { name: /^Itinerary Management/ }).click()
  await expect(nav.getByRole("link", { name: "Transport Fare Routes" })).toBeVisible()

  // Navigating opens the page's group and highlights only that page
  await page.goto(`${BASE}/admin/tourism-feedback`) // #165
  await expect(nav.getByRole("button", { name: /^Visitors & Reviews/ })).toHaveAttribute("aria-expanded", "true")
  await expect(nav.getByRole("link", { name: "Naawan Tourism Feedback" })).toHaveAttribute("aria-current", "page")
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1)
  await shot(page, "53-b-visitors-reviews-active")

  await page.goto(`${BASE}/admin/settings`)
  await expect(nav.getByRole("button", { name: /^System/ })).toHaveAttribute("aria-expanded", "true")
  await expect(nav.getByRole("link", { name: "Settings", exact: true })).toHaveAttribute("aria-current", "page")
  await shot(page, "53-c-system-group")

  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/admin/applications`)
  await page.getByRole("button", { name: "Open navigation" }).click()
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
    "/search?q=falls", "/register", "/contact", "/feedback", "/privacy", "/terms", "/safety", "/account/sign-in", "/account/sign-up", "/admin/login", "/admin/forgot-password"]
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

  // Home: the five quick links wrap (3 + 2) on a phone instead of running into each other
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`${BASE}/`)
  const quick = page.getByRole("navigation", { name: "Quick navigation" }).getByRole("link")
  await expect(quick).toHaveCount(5)
  const labels = await quick.evaluateAll((els) => els.map((el) => { const r = el.querySelector("span")!.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height } }))
  for (let i = 0; i < labels.length; i++) for (let j = i + 1; j < labels.length; j++) expect(overlap(labels[i], labels[j]), `quick links ${i} and ${j}`).toBe(false)
  await page.getByRole("navigation", { name: "Quick navigation" }).scrollIntoViewIfNeeded()
  await shot(page, "219-a-home-quick-links-phone")

  // Footer: the logo no longer runs into the Explore column
  const footer = page.locator("footer")
  await footer.scrollIntoViewIfNeeded()
  expect(overlap(await footer.getByRole("link").first().boundingBox(), await footer.getByRole("heading", { name: "Explore" }).boundingBox())).toBe(false)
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
  await expect(table.getByText("Estimated").first()).toBeVisible()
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
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park", "Joehanz Swimming Pool", "Naawan Boulevard"])
  await fillPanels(page, { days: 2 })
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
  expect(text).toContain("Tell the driver you're going to")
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
  await pickSpots(page, ["Kanapulan Falls", "Mahanggob Water Park", "Joehanz Swimming Pool", "Naawan Boulevard"])
  await fillPanels(page, { days: 2 })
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
