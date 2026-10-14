import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

const sendMail = vi.fn()
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail }) } }))

const { sendManagerCredentialsEmail } = await import("@/lib/services/email.service")

const params = {
  to: "manager@example.com",
  name: "Juan",
  tempPassword: "Temp-1234",
  spotName: "BEAT Naawan Resort",
  establishmentType: "ACCOMMODATION",
  address: "Brgy. Maputi, Naawan",
}

describe("sendManagerCredentialsEmail", () => {
  beforeEach(() => {
    sendMail.mockReset()
    vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.spyOn(console, "error").mockImplementation(() => {})
  })
  afterEach(() => {
    delete process.env.SMTP_HOST
  })

  it("reports not-configured (and does not throw) when SMTP_HOST is missing", async () => {
    delete process.env.SMTP_HOST
    await expect(sendManagerCredentialsEmail(params)).resolves.toEqual({ sent: false, status: "not-configured" })
    expect(sendMail).not.toHaveBeenCalled()
  })

  it("sends the login details and the assigned establishment", async () => {
    process.env.SMTP_HOST = "smtp.example.com"
    sendMail.mockResolvedValue({})
    await expect(sendManagerCredentialsEmail(params)).resolves.toEqual({ sent: true, status: "sent" })
    const mail = sendMail.mock.calls[0][0]
    expect(mail.to).toBe("manager@example.com")
    expect(mail.text).toContain("Temporary password: Temp-1234")
    expect(mail.text).toContain("Establishment: BEAT Naawan Resort")
    expect(mail.text).toContain("Type: Accommodation")
    expect(mail.text).toContain("Address: Brgy. Maputi, Naawan")
    expect(mail.text).toContain("/admin/login")
  })

  it("reports failed with the SMTP error instead of throwing", async () => {
    process.env.SMTP_HOST = "smtp.example.com"
    sendMail.mockRejectedValue(new Error("535 Authentication failed"))
    await expect(sendManagerCredentialsEmail(params)).resolves.toEqual({
      sent: false,
      status: "failed",
      error: "535 Authentication failed",
    })
  })
})
