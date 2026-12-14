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

  it("sends the login details and the assigned establishment to the manager's own registered email (#356)", async () => {
    process.env.SMTP_HOST = "smtp.example.com"
    sendMail.mockResolvedValue({ accepted: ["manager@example.com"], rejected: [] })
    await expect(sendManagerCredentialsEmail(params)).resolves.toEqual({ sent: true, status: "sent", delivery: "accepted", to: "manager@example.com" })
    const mail = sendMail.mock.calls[0][0]
    expect(mail.to).toBe("manager@example.com")
    expect(mail.text).toContain("Hi Juan,")
    expect(mail.text).toContain("Email: manager@example.com")
    expect(mail.subject).toContain("BEAT Naawan Resort")
    expect(mail.text).toContain("Temporary password: Temp-1234")
    expect(mail.text).toContain("Establishment: BEAT Naawan Resort")
    expect(mail.text).toContain("Type: Accommodation")
    expect(mail.text).toContain("Address: Brgy. Maputi, Naawan")
    // #326: the link opens the Manager Portal's sign-in page, not the Admin Portal
    expect(mail.text).toContain("/manager/login")
    expect(mail.text).not.toContain("/admin/login")
    expect(mail.html).toContain('href="http://localhost:3000/manager/login"')
  })

  it("reports failed when the mail server refuses the recipient (#356)", async () => {
    process.env.SMTP_HOST = "smtp.example.com"
    sendMail.mockResolvedValue({ accepted: [], rejected: ["manager@example.com"], response: "550 mailbox unavailable" })
    const r = await sendManagerCredentialsEmail(params)
    expect(r.sent).toBe(false)
    expect(r.status).toBe("failed")
    expect(r.error).toContain("550 mailbox unavailable")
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

  describe("with BREVO_API_KEY (#356: the real delivery result)", () => {
    beforeEach(() => { process.env.BREVO_API_KEY = "xkeysib-test"; vi.useFakeTimers() })
    afterEach(() => { delete process.env.BREVO_API_KEY; vi.useRealTimers() })
    const run = async (events: { event: string; reason?: string }[]) => {
      const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => ({
        ok: true,
        json: async () => (url.endsWith("/smtp/email") ? { messageId: "<m1@brevo>" } : { events }),
      }))
      vi.stubGlobal("fetch", fetchMock)
      const p = sendManagerCredentialsEmail(params)
      await vi.runAllTimersAsync()
      return { r: await p, fetchMock }
    }

    it("says delivered only when Brevo confirms it, sent to the manager", async () => {
      const { r, fetchMock } = await run([{ event: "requests" }, { event: "delivered" }])
      expect(r).toEqual({ sent: true, status: "sent", delivery: "delivered", to: "manager@example.com" })
      expect(sendMail).not.toHaveBeenCalled()
      const body = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body))
      expect(body.to).toEqual([{ email: "manager@example.com" }])
    })

    it("reports a bounce or block as failed, with the reason", async () => {
      const { r } = await run([{ event: "hardBounces", reason: "user unknown" }])
      expect(r.sent).toBe(false)
      expect(r.error).toContain("hard bounce")
      expect(r.error).toContain("user unknown")
    })

    it("says only accepted while Brevo has no delivery result yet", async () => {
      const { r } = await run([{ event: "requests" }])
      expect(r).toEqual({ sent: true, status: "sent", delivery: "accepted", to: "manager@example.com" })
    })
  })
})
