import { describe, it, expect, vi, beforeEach } from "vitest"

const db = {
  activityOffering: { findMany: vi.fn(), findFirst: vi.fn(), create: vi.fn(), update: vi.fn() },
  touristSpot: { update: vi.fn() },
}
const notify = { notifyAdminsAndManager: vi.fn().mockResolvedValue(undefined), notifyManagers: vi.fn().mockResolvedValue(undefined) }
vi.mock("@/lib/db/prisma", () => ({ prisma: db }))
vi.mock("@/lib/services/notifications.service", () => notify)
const svc = await import("@/lib/services/activity-offerings.service")

beforeEach(() => vi.clearAllMocks())

const fields = { name: "Waterfall Trekking", photoUrls: ["https://x/a.jpg", "https://x/b.jpg"], description: "A scenic trek to the falls." }

describe("Things to Do approval (#246)", () => {
  it("syncs TouristSpot.activities from approved, not deleted activities only", async () => {
    db.activityOffering.findMany.mockResolvedValue([{ activityId: "swim" }])
    await svc.syncSpotActivities("beat")
    expect(db.activityOffering.findMany.mock.calls[0][0].where).toMatchObject({ spotId: "beat", deletedAt: null, approvalStatus: "APPROVED" })
    expect(db.touristSpot.update).toHaveBeenCalledWith({ where: { id: "beat" }, data: { activities: { set: [{ id: "swim" }] } } })
  })

  it("a new activity is Pending Approval, keeps photoUrl = first photo, and tells the Admin", async () => {
    db.activityOffering.create.mockResolvedValue({ id: "o1", spot: { name: "Abaga Falls" } })
    await svc.createThingToDo("spot1", "mgr1", fields)
    const data = db.activityOffering.create.mock.calls[0][0].data
    expect(data).toMatchObject({ approvalStatus: "PENDING", spotId: "spot1", createdById: "mgr1", photoUrl: "https://x/a.jpg" })
    expect(notify.notifyAdminsAndManager).toHaveBeenCalledWith(null, expect.objectContaining({ title: "New Activity Submitted", link: "/admin/activities?highlight=o1" }))
  })

  it("editing a rejected one resubmits it; editing an approved one sends it back for review", async () => {
    db.activityOffering.update.mockResolvedValue({ id: "o1", spotId: "s", spot: { name: "Spot" } })
    db.activityOffering.findMany.mockResolvedValue([])
    db.activityOffering.findFirst.mockResolvedValueOnce({ approvalStatus: "REJECTED" }).mockResolvedValueOnce({ approvalStatus: "APPROVED" })
    await svc.updateThingToDo("o1", fields)
    await svc.updateThingToDo("o1", fields)
    expect(db.activityOffering.update.mock.calls[0][0].data).toMatchObject({ approvalStatus: "PENDING", rejectionReason: null })
    expect(notify.notifyAdminsAndManager.mock.calls.map((c) => c[1].title)).toEqual(["Rejected Activity Corrected and Resubmitted", "Approved Activity Updated for Review"])
  })

  it("a deleted activity can't be edited or reviewed", async () => {
    db.activityOffering.findFirst.mockResolvedValue(null)
    expect(await svc.updateThingToDo("gone", fields)).toBeNull()
    expect(await svc.reviewThingToDo("gone", "admin", "APPROVED")).toBeNull()
    expect(db.activityOffering.update).not.toHaveBeenCalled()
  })

  it("rejecting saves the reason and tells the spot's manager", async () => {
    db.activityOffering.findFirst.mockResolvedValue({ id: "o1" })
    db.activityOffering.findMany.mockResolvedValue([])
    db.activityOffering.update.mockResolvedValue({ id: "o1", name: "Camping", spotId: "s", activity: null, spot: { name: "Monte", slug: "monte", managerId: "m1" } })
    await svc.reviewThingToDo("o1", "admin", "REJECTED", "Unsafe or prohibited activity")
    expect(db.activityOffering.update.mock.calls[0][0].data).toMatchObject({ approvalStatus: "REJECTED", rejectionReason: "Unsafe or prohibited activity", reviewedById: "admin" })
    expect(notify.notifyManagers).toHaveBeenCalledWith("m1", expect.objectContaining({ title: "Activity Rejected", message: expect.stringContaining("Unsafe or prohibited activity") }))
  })
})
