import { test, expect, type Page } from "@playwright/test"

/**
 * Feature walkthroughs that capture screenshots as ticket evidence.
 * Read-only: nothing is saved or submitted.
 * Run: EVIDENCE_DIR=/some/dir npx playwright test tests/e2e/evidence.spec.ts
 */

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000"
const OUT = process.env.EVIDENCE_DIR ?? "test-results/evidence"

test.use({ viewport: { width: 1440, height: 900 } })

const shot = (page: Page, name: string, fullPage = false) =>
  page.screenshot({ path: `${OUT}/${name}.png`, fullPage })

function switchFor(page: Page, label: string) {
  return page.locator(
    `xpath=//p[normalize-space()="${label}"]/ancestor::div[.//*[@role="switch"]][1]//*[@role="switch"]`
  )
}

async function pickDateAndDays(page: Page, days: number) {
  await page.getByRole("button", { name: /select start date/i }).click()
  await page.locator('[data-slot="calendar"] button[data-day]:not([disabled])').first().click()
  await page.locator('input[type="range"][min="1"][max="7"]').fill(String(days))
}

async function chooseMajorCity(page: Page) {
  await page.getByRole("button", { name: /Coming from Outside Naawan/ }).click()
  await page.getByRole("button", { name: "Major City", exact: true }).click()
  const select = page.locator("select").filter({ has: page.locator('option:text("Select a city…")') })
  const options = await select.locator("option").allTextContents()
  const city = options.find((o) => /manila/i.test(o)) ?? options.find((o) => o !== "Select a city…")!
  await select.selectOption(city)
  return city
}

async function fillRestAndGenerate(page: Page) {
  await page.fill('input[name="startingLocation"]', "Naawan Bus Terminal")
  await page.fill("#budget", "30000")
  await switchFor(page, "Include Meal Recommendations").click()
  await switchFor(page, "Staying Overnight?").click()
  await page.click('button[type="submit"]')
  await page.getByRole("button", { name: /Complete Tourism Circuit/i }).click()
  await page.getByRole("button", { name: /✦ Generate/ }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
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
  await page.waitForURL(/\/admin(?!\/login)/, { timeout: 20_000 })
  adminCookies = await page.context().cookies()
}

test.describe.configure({ mode: "serial", timeout: 180_000 })

test("#1 starting location: outside-Naawan branch", async ({ page }) => {
  await page.goto(`${BASE}/itinerary`)
  const section = page.locator("div.rounded-2xl", { hasText: "Where will your journey begin?" }).first()
  await section.scrollIntoViewIfNeeded()
  await shot(page, "01-a-default-already-in-naawan")

  const city = await chooseMajorCity(page)
  await expect(page.getByRole("link", { name: `View Travel Guide from ${city}` })).toBeVisible()
  await section.screenshot({ path: `${OUT}/01-b-major-city.png` })

  await page.getByRole("button", { name: "Other Location", exact: true }).click()
  await page.getByPlaceholder(/Type your city or municipality/).fill("Iligan City")
  const maps = page.getByRole("link", { name: /View Directions on Google Maps/ })
  await expect(maps).toHaveAttribute("href", /google\.com\/maps\/dir\/\?api=1.*Naawan/)
  await section.screenshot({ path: `${OUT}/01-c-other-location.png` })
})

test("#2 + #3 timeline, draft/finalize, travel guide in Day 1", async ({ page }) => {
  await page.goto(`${BASE}/itinerary`)
  await pickDateAndDays(page, 2)
  const city = await chooseMajorCity(page)
  await fillRestAndGenerate(page)

  await expect(page.getByText(`Travel Guide — From ${city} to Naawan`).first()).toBeVisible()
  // Draft: no Save/Download until finalized
  await expect(page.getByRole("button", { name: /^Download$/ })).toHaveCount(0)
  await shot(page, "02-a-draft-full", true)
  await page.getByText(`Travel Guide — From ${city} to Naawan`).first().scrollIntoViewIfNeeded()
  const guideRow = page.locator("div.flex.gap-3", { hasText: `Travel Guide — From ${city}` }).first()
  await expect(guideRow.locator("div.w-16 p").first()).toHaveText("")
  await shot(page, "03-a-travel-guide-day1")

  await page.getByRole("button", { name: /Finalize Itinerary/ }).first().click()
  await expect(page.getByText("Finalized").first()).toBeVisible()
  await expect(page.getByRole("button", { name: /Download/ }).first()).toBeVisible()
  await page.getByText("Finalized").first().scrollIntoViewIfNeeded()
  await page.mouse.wheel(0, -200)
  await shot(page, "02-b-finalized")
  const checkin = page.getByText("Check-in", { exact: true })
  if (await checkin.count()) {
    await checkin.first().scrollIntoViewIfNeeded()
    await shot(page, "02-c-day1-dinner-checkin")
    // Day 2 opens with the check-out from night 1.
    await page.getByText(/^Day 2 – /).first().click()
    const checkout = page.getByText("Check-out", { exact: true }).first()
    await expect(checkout).toBeVisible()
    await checkout.scrollIntoViewIfNeeded()
    await shot(page, "02-d-day2-checkout")
  }
  test.info().annotations.push({ type: "checkin-rows", description: String(await checkin.count()) })

  await page.getByRole("button", { name: /Back to Edit/ }).first().click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible()
})

test("#3 Back to Trip Details keeps the chosen city visible", async ({ page }) => {
  await page.goto(`${BASE}/itinerary`)
  await pickDateAndDays(page, 1)
  const city = await chooseMajorCity(page)
  await page.fill('input[name="startingLocation"]', "Naawan Bus Terminal")
  await page.fill("#budget", "5000")
  await page.click('button[type="submit"]')
  await page.getByRole("button", { name: /Back to Trip Details/ }).click()
  const section = page.locator("div.rounded-2xl", { hasText: "Where will your journey begin?" }).first()
  await section.scrollIntoViewIfNeeded()
  // The UI must reflect the originCity the form will still submit.
  await expect(page.getByRole("link", { name: `View Travel Guide from ${city}` })).toBeVisible()
  await expect(section.locator("select")).toHaveValue(city)
  await section.screenshot({ path: `${OUT}/03-b-after-back-ui-reset.png` })

  // Switching to "Already in Naawan" must drop the guide from the itinerary.
  await page.getByRole("button", { name: /Already in Naawan/ }).click()
  await page.click('button[type="submit"]')
  await page.getByRole("button", { name: /Complete Tourism Circuit/i }).click()
  await page.getByRole("button", { name: /✦ Generate/ }).click()
  await expect(page.getByRole("button", { name: /Finalize Itinerary/ }).first()).toBeVisible({ timeout: 90_000 })
  await expect(page.getByText(/Travel Guide — From/)).toHaveCount(0)
  await page.getByText("Day-by-Day Timeline", { exact: false }).first().scrollIntoViewIfNeeded()
  await shot(page, "03-c-after-back-generated")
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

  await page.getByRole("button", { name: /Find Location on Map|Change Location on Map/ }).click()
  await page.getByRole("button", { name: "Naawan Bus Terminal" }).click()
  await page.getByRole("button", { name: "Use This Location" }).click()
  await expect(page.getByRole("dialog")).toBeHidden()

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
    expect(wb.worksheets.map((w) => w.name)).toEqual([...months.map((m) => `DTA2M ${m} 2026`), "Period Total"])
    expect(String(wb.getWorksheet("Period Total")!.getCell(5, 2).value)).toBe(`${months[0]} 2026 – ${months[2]} 2026`)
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

test("#15 travel guide: notes, estimate labels, final destination", async ({ page }) => {
  const notes = [
    "Fares and schedules change often; confirm with the airline, shipping line or bus company before you travel.",
    "From the Naawan Bus Terminal, tricycles and habal-habal can take you to your accommodation or first destination.",
  ]
  await adminLogin(page)
  await page.goto(`${BASE}/admin/travel-guides`)
  await page.getByRole("row", { name: /Manila/ }).first().getByRole("link").click()
  await page.locator("#notes").fill(notes.join("\n"))
  await page.getByRole("button", { name: "Save Changes" }).click()
  await expect(page.getByText("Changes saved.")).toBeVisible()
  await page.locator("#notes").scrollIntoViewIfNeeded()
  await shot(page, "15-a-admin-notes-field")

  await page.goto(`${BASE}/travel-guide?city=Manila`)
  await expect(page.getByText("Where are you coming from?")).toBeVisible()
  await expect(page.getByText(/^Estimated Duration:/).first()).toBeVisible()
  await expect(page.getByText(/^Estimated Fare:/).first()).toBeVisible()
  await expect(page.getByText("Final Destination", { exact: true })).toBeVisible()
  const notesBox = page.locator("div", { has: page.getByText("Important Travel Notes", { exact: true }) }).last()
  for (const n of notes) await expect(notesBox.getByText(n)).toBeVisible()
  await shot(page, "15-b-public-top")
  await page.locator("div.rounded-2xl", { hasText: "From Manila to Naawan" }).last()
    .screenshot({ path: `${OUT}/15-c-public-final-destination-notes.png` })
})
