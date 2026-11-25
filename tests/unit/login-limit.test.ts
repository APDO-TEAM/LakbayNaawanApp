import { beforeEach, describe, expect, it, vi } from "vitest"

// Staff on one network (same IP) sign in correctly many times; only wrong passwords count, per email.
vi.mock("next/headers", () => ({ headers: async () => new Map([["x-forwarded-for", "203.0.113.7"]]) }))
const users: Record<string, { id: string; email: string; name: string; image: null; password: string; role: string; status: string }> = {
  "admin@lakbaynaawan.ph": { id: "a", email: "admin@lakbaynaawan.ph", name: "Admin", image: null, password: "hash:right-admin", role: "ADMIN", status: "ACTIVE" },
  "manager@lakbaynaawan.ph": { id: "m", email: "manager@lakbaynaawan.ph", name: "Manager", image: null, password: "hash:right-manager", role: "MANAGER", status: "ACTIVE" },
}
vi.mock("@/lib/db/prisma", () => ({ prisma: { user: { findUnique: async ({ where }: { where: { email: string } }) => users[where.email] ?? null } } }))
vi.mock("next-auth", () => ({ CredentialsSignin: class extends Error { code = "credentials" } }))
vi.mock("next-auth/providers/credentials", () => ({ default: (cfg: unknown) => cfg }))
vi.mock("bcryptjs", () => ({ compare: async (pw: string, hash: string) => hash === `hash:${pw}` }))

async function authorize() {
  vi.resetModules()
  const { credentialsFor } = await import("@/lib/auth/credentials")
  const provider = credentialsFor("staff") as unknown as { options?: { authorize?: (c: unknown) => Promise<unknown> }; authorize?: (c: unknown) => Promise<unknown> }
  const fn = provider.options?.authorize ?? provider.authorize
  return (email: string, password: string) => fn!({ email, password })
}

describe("staff sign-in limit (login issue: everyone locked out after a few sign-ins)", () => {
  let signIn: (email: string, password: string) => Promise<unknown>
  beforeEach(async () => { signIn = await authorize() })

  it("correct sign-ins from one network never lock anyone out", async () => {
    for (let i = 0; i < 12; i++) {
      expect(await signIn("admin@lakbaynaawan.ph", "right-admin")).toMatchObject({ id: "a" })
      expect(await signIn("manager@lakbaynaawan.ph", "right-manager")).toMatchObject({ id: "m" })
    }
  })

  it("5 wrong passwords pause only that email, with a clear reason; others on the network still sign in", async () => {
    for (let i = 0; i < 5; i++) expect(await signIn("admin@lakbaynaawan.ph", "old-password")).toBeNull()
    await expect(signIn("admin@lakbaynaawan.ph", "right-admin")).rejects.toMatchObject({ code: "too_many_attempts" })
    expect(await signIn("manager@lakbaynaawan.ph", "right-manager")).toMatchObject({ id: "m" })
  })

  it("a correct sign-in clears earlier wrong tries for that email", async () => {
    for (let i = 0; i < 4; i++) expect(await signIn("admin@lakbaynaawan.ph", "old-password")).toBeNull()
    expect(await signIn("admin@lakbaynaawan.ph", "right-admin")).toMatchObject({ id: "a" })
    for (let i = 0; i < 4; i++) expect(await signIn("admin@lakbaynaawan.ph", "old-password")).toBeNull()
    expect(await signIn("admin@lakbaynaawan.ph", "right-admin")).toMatchObject({ id: "a" })
  })
})
