import { describe, it, expect, vi } from "vitest"

vi.mock("next/headers", () => ({ cookies: vi.fn() }))
vi.mock("@/lib/auth/auth", () => ({ auth: vi.fn() }))
vi.mock("@/lib/auth/tourist-auth", () => ({ getTouristSession: vi.fn() }))

const { readGuestToken } = await import("@/lib/services/guest-plan-allowance")
const { createHmac } = await import("crypto")

const secret = process.env.NEXTAUTH_SECRET ?? process.env.AUTH_SECRET ?? "dev-only-guest-plan-secret"
const signed = (t: string) => `${t}.${createHmac("sha256", secret).update(`guest-plan:${t}`).digest("base64url")}`

describe("guest one-free-plan cookie (#162)", () => {
  it("accepts a cookie signed by the server", () => {
    expect(readGuestToken(signed("abc123"))).toBe("abc123")
  })
  it("rejects a missing, malformed or forged cookie", () => {
    expect(readGuestToken(undefined)).toBeNull()
    expect(readGuestToken("abc123")).toBeNull()
    expect(readGuestToken("abc123.forged")).toBeNull()
    expect(readGuestToken(signed("abc123").replace("abc123", "xyz789"))).toBeNull()
  })
})
