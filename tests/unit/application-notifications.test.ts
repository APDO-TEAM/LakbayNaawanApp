import { describe, it, expect, vi, beforeEach } from "vitest"

const db = {
  establishmentApplication: { create: vi.fn(), updateMany: vi.fn() },
  notification: { updateMany: vi.fn() },
  $transaction: vi.fn(async (ops: unknown[]) => ops),
}
vi.mock("@/lib/db/prisma", () => ({ prisma: db }))
const notify = vi.fn().mockResolvedValue(undefined)
vi.mock("@/lib/services/notifications.service", () => ({ notifyAdminsAndManager: notify }))
vi.mock("@/lib/services/email.service", () => ({}))

const { createApplication, markApplicationSeen } = await import("@/lib/services/establishment-applications.service")

beforeEach(() => vi.clearAllMocks())

const input = {
  establishmentType: "ACCOMMODATION", name: "Seaside Inn", description: "A test inn by the sea.", address: "Poblacion, Naawan",
  applicantName: "Juan", applicantEmail: "juan@example.com", businessPermitKey: "permits/x.pdf", photoUrls: [], accommodationType: "Inn", amenityIds: [],
} as never

describe("new establishment application notifies admins (Revision Report v2 §7)", () => {
  it("sends an admin notification linking to the application", async () => {
    db.establishmentApplication.create.mockResolvedValue({ id: "app1" })
    await createApplication(input)
    expect(notify).toHaveBeenCalledWith(null, expect.objectContaining({
      title: "New Accommodation Application",
      link: "/admin/applications/app1",
    }), { once: true })
  })

  it("still saves the application if notifying fails", async () => {
    db.establishmentApplication.create.mockResolvedValue({ id: "app2" })
    notify.mockRejectedValueOnce(new Error("db down"))
    vi.spyOn(console, "error").mockImplementation(() => {})
    await expect(createApplication(input)).resolves.toMatchObject({ id: "app2" })
  })

  it("opening it clears New and that admin's notification, not the status", async () => {
    await markApplicationSeen("app1", "admin1")
    expect(db.establishmentApplication.updateMany.mock.calls[0][0]).toEqual({ where: { id: "app1", seenByAdminAt: null }, data: { seenByAdminAt: expect.any(Date) } })
    expect(db.notification.updateMany.mock.calls[0][0].where).toEqual({ userId: "admin1", link: "/admin/applications/app1", isRead: false })
  })
})
