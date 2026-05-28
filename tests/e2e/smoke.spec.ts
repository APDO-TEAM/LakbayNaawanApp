import { test, expect } from "@playwright/test"

const BASE = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000"

test.describe("Public pages", () => {
  test("homepage loads with correct title", async ({ page }) => {
    await page.goto(BASE)
    await expect(page).toHaveTitle(/LakbayNaawan/)
    await expect(page.locator("h1")).toContainText("Naawan")
  })

  test("destinations page loads and shows content", async ({ page }) => {
    await page.goto(`${BASE}/destinations`)
    await expect(page).toHaveTitle(/Destinations/)
    // Should show the page header
    await expect(page.locator("h1")).toContainText("Destinations")
  })

  test("itinerary builder page loads", async ({ page }) => {
    await page.goto(`${BASE}/itinerary`)
    await expect(page).toHaveTitle(/Itinerary/)
    // Should show step 1 form
    await expect(page.locator("text=Trip Details")).toBeVisible()
  })

  test("health check endpoint returns healthy status", async ({ page }) => {
    const response = await page.goto(`${BASE}/api/health`)
    expect(response?.status()).toBe(200)
    const json = await response?.json()
    expect(json).toHaveProperty("status")
    expect(json.checks).toHaveProperty("database")
  })

  test("sitemap.xml is accessible", async ({ page }) => {
    const response = await page.goto(`${BASE}/sitemap.xml`)
    expect(response?.status()).toBe(200)
    const text = await response?.text()
    expect(text).toContain("<?xml")
    expect(text).toContain("<urlset")
  })

  test("robots.txt is accessible", async ({ page }) => {
    const response = await page.goto(`${BASE}/robots.txt`)
    expect(response?.status()).toBe(200)
    const text = await response?.text()
    expect(text).toContain("User-agent")
    expect(text).toContain("Sitemap")
  })
})

test.describe("Authentication", () => {
  test("login page loads correctly", async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await expect(page).toHaveTitle(/Sign In/)
    await expect(page.locator('input[type="email"]')).toBeVisible()
    await expect(page.locator('input[type="password"]')).toBeVisible()
    await expect(page.locator('button[type="submit"]')).toBeVisible()
  })

  test("admin routes redirect unauthenticated users to login", async ({ page }) => {
    await page.goto(`${BASE}/admin`)
    await expect(page).toHaveURL(/login/)
  })

  test("manager routes redirect unauthenticated users to login", async ({ page }) => {
    await page.goto(`${BASE}/manager`)
    await expect(page).toHaveURL(/login/)
  })

  test("login with invalid credentials shows error", async ({ page }) => {
    await page.goto(`${BASE}/login`)
    await page.fill('input[type="email"]', "invalid@example.com")
    await page.fill('input[type="password"]', "wrongpassword")
    await page.click('button[type="submit"]')

    // Should show error message (stays on login page or shows error)
    await page.waitForTimeout(2000)
    const url = page.url()
    // Either stayed on login or shows error
    expect(url).toContain("login")
  })
})

test.describe("QR public pages", () => {
  test("scan page without spot param shows fallback", async ({ page }) => {
    await page.goto(`${BASE}/scan`)
    await expect(page.locator("text=Visitor Check-in")).toBeVisible()
    // Without spot param, should show a help message
    await expect(page.locator("text=requires a valid spot")).toBeVisible()
  })

  test("feedback page without spot param shows fallback", async ({ page }) => {
    await page.goto(`${BASE}/feedback`)
    await expect(page.locator("text=Leave Feedback")).toBeVisible()
    await expect(page.locator("text=requires a valid spot")).toBeVisible()
  })

  test("scan page with invalid spot shows unavailable message", async ({ page }) => {
    await page.goto(`${BASE}/scan?spot=invalid-spot-id-that-does-not-exist`)
    await expect(page.locator("text=Destination Unavailable")).toBeVisible()
  })
})

test.describe("Not found", () => {
  test("shows custom 404 for unknown routes", async ({ page }) => {
    await page.goto(`${BASE}/this-page-does-not-exist-at-all`)
    await expect(page.locator("text=Page Not Found")).toBeVisible()
  })
})
