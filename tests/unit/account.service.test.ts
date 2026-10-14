import { describe, it, expect, vi, beforeEach } from "vitest"
import { hash } from "bcryptjs"

const db = {
  user: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), update: vi.fn() },
  verificationToken: { deleteMany: vi.fn(), create: vi.fn(), findFirst: vi.fn() },
  $transaction: vi.fn(async (ops: unknown[]) => ops),
}
vi.mock("@/lib/db/prisma", () => ({ prisma: db }))
const sendCode = vi.fn()
vi.mock("@/lib/services/email.service", () => ({ sendEmailChangeCodeEmail: sendCode }))

const { changePassword, requestEmailChange, confirmEmailChange } = await import("@/lib/services/account.service")

let passwordHash: string
beforeEach(async () => {
  vi.clearAllMocks()
  vi.spyOn(console, "warn").mockImplementation(() => {})
  passwordHash ??= await hash("OldPass123", 4)
  db.user.findUnique.mockImplementation(async ({ where }: { where: { id?: string; email?: string } }) =>
    where.id === "u1" ? { password: passwordHash, name: "Mgr", email: "old@example.com" } : null
  )
})

describe("changePassword", () => {
  it("rejects a wrong current password and leaves the hash alone", async () => {
    expect(await changePassword("u1", "nope", "NewPass123")).toEqual({ ok: false, error: "Current password is incorrect." })
    expect(db.user.update).not.toHaveBeenCalled()
  })

  it("stores a new bcrypt hash, never the plain password", async () => {
    expect(await changePassword("u1", "OldPass123", "NewPass123")).toEqual({ ok: true })
    const saved = db.user.update.mock.calls[0][0].data.password as string
    expect(saved).not.toBe("NewPass123")
    expect(saved.startsWith("$2")).toBe(true)
  })
})

describe("requestEmailChange", () => {
  it("refuses an email another account already uses", async () => {
    db.user.findUnique.mockImplementation(async ({ where }: { where: { id?: string; email?: string } }) =>
      where.id === "u1" ? { password: passwordHash, name: "Mgr", email: "old@example.com" } : { id: "u2" }
    )
    const r = await requestEmailChange("u1", "OldPass123", "taken@example.com")
    expect(r).toEqual({ ok: false, error: "That email is already used by another account." })
    expect(sendCode).not.toHaveBeenCalled()
  })

  it("stores only a hash of the code and emails the code to the NEW address", async () => {
    sendCode.mockResolvedValue({ sent: true, status: "sent" })
    const r = await requestEmailChange("u1", "OldPass123", "new@example.com")
    expect(r).toEqual({ ok: true, emailStatus: "sent" })
    const { to, code } = sendCode.mock.calls[0][0]
    expect(to).toBe("new@example.com")
    expect(code).toMatch(/^\d{6}$/)
    const stored = db.verificationToken.create.mock.calls[0][0].data
    expect(stored.token).not.toContain(code)
    expect(stored.identifier).toBe("email-change:u1:new@example.com")
  })

  it("discards the code and reports the error when the email fails to send", async () => {
    sendCode.mockResolvedValue({ sent: false, status: "failed", error: "535" })
    const r = await requestEmailChange("u1", "OldPass123", "new@example.com")
    expect(r.ok).toBe(false)
    expect(db.verificationToken.deleteMany).toHaveBeenCalledTimes(2)
  })
})

describe("confirmEmailChange", () => {
  it("rejects a wrong or expired code without touching the account", async () => {
    db.verificationToken.findFirst.mockResolvedValue({ token: "different", expires: new Date(Date.now() + 60_000) })
    expect((await confirmEmailChange("u1", "new@example.com", "123456")).ok).toBe(false)
    db.verificationToken.findFirst.mockResolvedValue({ token: "x", expires: new Date(Date.now() - 1) })
    expect(await confirmEmailChange("u1", "new@example.com", "123456")).toEqual({ ok: false, error: "This code has expired. Request a new one." })
    expect(db.user.update).not.toHaveBeenCalled()
  })

  it("updates the email when the code matches", async () => {
    sendCode.mockResolvedValue({ sent: true, status: "sent" })
    await requestEmailChange("u1", "OldPass123", "new@example.com")
    const { code } = sendCode.mock.calls[0][0]
    const { token } = db.verificationToken.create.mock.calls[0][0].data
    db.verificationToken.findFirst.mockResolvedValue({ token, expires: new Date(Date.now() + 60_000) })
    db.user.findUnique.mockResolvedValue(null)
    db.user.findUniqueOrThrow.mockResolvedValue({ email: "old@example.com" })
    expect(await confirmEmailChange("u1", "new@example.com", code)).toEqual({ ok: true, oldEmail: "old@example.com" })
    expect(db.user.update.mock.calls[0][0].data.email).toBe("new@example.com")
  })
})
