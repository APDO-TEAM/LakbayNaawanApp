import { describe, it, expect } from "vitest"
import {
  isAdmin,
  isManager,
  isTourist,
  canAccessAdmin,
  canAccessManager,
  getDefaultRedirectForRole,
} from "@/lib/auth/permissions"

describe("isAdmin", () => {
  it("returns true for ADMIN role", () => {
    expect(isAdmin("ADMIN")).toBe(true)
  })

  it("returns false for non-ADMIN roles", () => {
    expect(isAdmin("MANAGER")).toBe(false)
    expect(isAdmin("TOURIST")).toBe(false)
  })
})

describe("isManager", () => {
  it("returns true for MANAGER role", () => {
    expect(isManager("MANAGER")).toBe(true)
  })

  it("returns false for non-MANAGER roles", () => {
    expect(isManager("ADMIN")).toBe(false)
    expect(isManager("TOURIST")).toBe(false)
  })
})

describe("isTourist", () => {
  it("returns true for TOURIST role", () => {
    expect(isTourist("TOURIST")).toBe(true)
  })
})

describe("canAccessAdmin", () => {
  it("allows ADMIN access", () => {
    expect(canAccessAdmin("ADMIN")).toBe(true)
  })

  it("denies MANAGER access to admin", () => {
    expect(canAccessAdmin("MANAGER")).toBe(false)
  })

  it("denies TOURIST access to admin", () => {
    expect(canAccessAdmin("TOURIST")).toBe(false)
  })
})

describe("canAccessManager", () => {
  it("allows ADMIN to access manager panel", () => {
    expect(canAccessManager("ADMIN")).toBe(true)
  })

  it("allows MANAGER to access manager panel", () => {
    expect(canAccessManager("MANAGER")).toBe(true)
  })

  it("denies TOURIST access to manager panel", () => {
    expect(canAccessManager("TOURIST")).toBe(false)
  })
})

describe("getDefaultRedirectForRole", () => {
  it("redirects ADMIN to /admin", () => {
    expect(getDefaultRedirectForRole("ADMIN")).toBe("/admin")
  })

  it("redirects MANAGER to /manager", () => {
    expect(getDefaultRedirectForRole("MANAGER")).toBe("/manager")
  })

  it("redirects TOURIST to /", () => {
    expect(getDefaultRedirectForRole("TOURIST")).toBe("/")
  })
})
