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
    delete process.env.RESEND_API_KEY
    vi.unstubAllGlobals()
  })

  it("reports not-configured (and does not throw) when SMTP_HOST is missing", async () => {
    delete process.env.SMTP_HOST
    await expect(sendManagerCredentialsEmail(params)).resolves.toEqual({ sent: false, status: "not-configured" })
    expect(sendMail).not.toHaveBeenCalled()
  })

  it("sends the login details and the assigned establishment to the designated recipient, not the manager (#279)", async () => {
    process.env.SMTP_HOST = "smtp.example.com"
    sendMail.mockResolvedValue({})
    await expect(sendManagerCredentialsEmail(params)).resolves.toEqual({ sent: true, status: "sent" })
    const mail = sendMail.mock.calls[0][0]
    expect(mail.to).toBe("rubiejane.jabagat@msunaawan.edu.ph")
    // The manager's registered login email stays as it is, inside the email
    expect(mail.text).toContain("Email: manager@example.com")
    expect(mail.text).toContain("Manager: Juan")
    expect(mail.subject).toContain("manager@example.com")
    expect(mail.text).toContain("Temporary password: Temp-1234")
    expect(mail.text).toContain("Establishment: BEAT Naawan Resort")
    expect(mail.text).toContain("Type: Accommodation")
    expect(mail.text).toContain("Address: Brgy. Maputi, Naawan")
    // #326: the link opens the Manager Portal's sign-in page, not the Admin Portal
    expect(mail.text).toContain("/manager/login")
    expect(mail.text).not.toContain("/admin/login")
    expect(mail.html).toContain('href="http://localhost:3000/manager/login"')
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

  it("uses Resend when RESEND_API_KEY is set, to the same recipient (#279)", async () => {
    process.env.RESEND_API_KEY = "re_test"
    process.env.SMTP_HOST = "smtp.example.com"
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: "x" }) })
    vi.stubGlobal("fetch", fetchMock)
    await expect(sendManagerCredentialsEmail(params)).resolves.toEqual({ sent: true, status: "sent" })
    expect(sendMail).not.toHaveBeenCalled()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("https://api.resend.com/emails")
    expect(init.headers.Authorization).toBe("Bearer re_test")
    const body = JSON.parse(init.body)
    expect(body.to).toEqual(["rubiejane.jabagat@msunaawan.edu.ph"])
    expect(body.text).toContain("Email: manager@example.com")
    expect(body.text).toContain("Temporary password: Temp-1234")
  })

  it("reports Resend's error message when Resend refuses", async () => {
    process.env.RESEND_API_KEY = "re_test"
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 403, json: async () => ({ message: "You can only send testing emails to your own email address" }) }))
    await expect(sendManagerCredentialsEmail(params)).resolves.toEqual({ sent: false, status: "failed", error: "You can only send testing emails to your own email address" })
  })
})
