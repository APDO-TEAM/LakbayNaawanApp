import { test, expect, type Page } from "@playwright/test"

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000"

/**
 * Trip Schedule's start date uses a Popover + react-day-picker Calendar (no plain
 * <input name="startDate">), and Number of Days/Travelers are +/- counter widgets
 * driven by react-hook-form Controllers rather than named inputs. Fills the minimum
 * required fields to advance past step 1.
 */
async function fillStep1(page: Page, { startingLocation = "Cagayan de Oro City", numberOfDays = 2, budget = 5000 } = {}) {
  await page.getByRole("button", { name: /select start date/i }).click()
  await page.locator('[data-slot="calendar"] button[data-day]:not([disabled])').first().click()

  await page.locator('input[type="range"][min="1"][max="7"]').fill(String(numberOfDays))

  await page.fill('input[name="startingLocation"]', startingLocation)
  await page.fill("#budget", String(budget))

  await page.click('button[type="submit"]')
}

test.describe("Itinerary Builder flow", () => {
  test("step 1 validates required fields", async ({ page }) => {
    await page.goto(`${BASE}/itinerary`)
    await page.getByRole("button", { name: /Generate My Itinerary/ }).click()

    // Try to continue without filling in required fields
    await page.click('button[type="submit"]')

    // Should show validation errors (start date and starting location are both required)
    await expect(page.locator("text=Please pick a start date")).toBeVisible({ timeout: 3000 })
  })

  test("step 1 to step 2 navigation works with valid data", async ({ page }) => {
    await page.goto(`${BASE}/itinerary`)
    await page.getByRole("button", { name: /Generate My Itinerary/ }).click()
    await fillStep1(page)

    // Should advance to theme selection
    await expect(page.getByRole("heading", { name: /Choose Your Theme/i })).toBeVisible({ timeout: 5000 })
  })

  test("theme selection shows the 4 user-selectable themes", async ({ page }) => {
    await page.goto(`${BASE}/itinerary`)
    await page.getByRole("button", { name: /Generate My Itinerary/ }).click()
    await fillStep1(page)

    // Only 4 of the 7 ItineraryTheme enum values are wired into the theme picker UI
    // (see components/features/itinerary/theme-selector.tsx DISPLAYED_THEME_VALUES).
    // Scoped to role=button so this doesn't false-match unrelated copy elsewhere on the
    // page (e.g. the footer's "...lush mountains..." tagline contains "Mountain" too).
    await expect(page.getByRole("button", { name: /Complete Tourism Circuit/i })).toBeVisible({ timeout: 5000 })
    await expect(page.getByRole("button", { name: /Nature & Waterfalls/i })).toBeVisible()
    await expect(page.getByRole("button", { name: /Mountain Adventure/i })).toBeVisible()
    await expect(page.getByRole("button", { name: /Relaxation & Wellness/i })).toBeVisible()
  })
})
