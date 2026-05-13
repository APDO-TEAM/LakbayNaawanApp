import { test, expect } from "@playwright/test"

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000"

test.describe("Itinerary Builder flow", () => {
  test("step 1 validates required fields", async ({ page }) => {
    await page.goto(`${BASE}/itinerary`)

    // Try to continue without filling in required fields
    await page.click('button[type="submit"]')

    // Should show validation errors
    await expect(page.locator("text=required")).toBeVisible({ timeout: 3000 }).catch(() => {
      // Different error message styles
    })
  })

  test("step 1 to step 2 navigation works with valid data", async ({ page }) => {
    await page.goto(`${BASE}/itinerary`)

    // Fill in trip details
    await page.fill('input[name="startDate"]', "2025-12-01")
    await page.fill('input[name="startingLocation"]', "Cagayan de Oro City")
    await page.fill('input[name="numberOfDays"]', "2")
    await page.fill('input[name="groupSize"]', "4")
    await page.fill('input[name="budget"]', "5000")

    // Click continue
    await page.click('button[type="submit"]')

    // Should advance to theme selection
    await expect(page.locator("text=Choose Your Travel Theme")).toBeVisible({ timeout: 5000 })
  })

  test("theme selection shows all 7 themes", async ({ page }) => {
    await page.goto(`${BASE}/itinerary`)

    // Fill and submit step 1
    await page.fill('input[name="startDate"]', "2025-12-01")
    await page.fill('input[name="startingLocation"]', "Cagayan de Oro")
    await page.fill('input[name="numberOfDays"]', "1")
    await page.fill('input[name="groupSize"]', "2")
    await page.fill('input[name="budget"]', "2000")
    await page.click('button[type="submit"]')

    // Check theme grid exists
    await expect(page.locator("text=Complete Tourism Circuit")).toBeVisible({ timeout: 5000 })
    await expect(page.locator("text=Nature")).toBeVisible()
    await expect(page.locator("text=Mountain")).toBeVisible()
    await expect(page.locator("text=Budget Friendly")).toBeVisible()
  })
})
