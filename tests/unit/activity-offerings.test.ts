import { describe, it, expect, vi, beforeEach } from "vitest"

const db = {
  activityOffering: { findMany: vi.fn(), upsert: vi.fn(), update: vi.fn(), delete: vi.fn() },
  touristSpot: { update: vi.fn() },
}
vi.mock("@/lib/db/prisma", () => ({ prisma: db }))
const { syncSpotActivities, upsertOffering, deleteOffering } = await import("@/lib/services/activity-offerings.service")

beforeEach(() => vi.clearAllMocks())

describe("activity offerings keep TouristSpot.activities in sync", () => {
  it("links only ACTIVE offerings of ACTIVE activities", async () => {
    db.activityOffering.findMany.mockResolvedValue([{ activityId: "swim" }, { activityId: "picnic" }])
    await syncSpotActivities("beat")
    expect(db.activityOffering.findMany.mock.calls[0][0].where).toEqual({ spotId: "beat", isActive: true, activity: { isActive: true } })
    expect(db.touristSpot.update).toHaveBeenCalledWith({
      where: { id: "beat" },
      data: { activities: { set: [{ id: "swim" }, { id: "picnic" }] } },
    })
  })

  it("re-syncs the spot after adding and after removing an offering", async () => {
    db.activityOffering.upsert.mockResolvedValue({ id: "o1", spotId: "beat" })
    db.activityOffering.delete.mockResolvedValue({ spotId: "beat", photoUrl: null })
    db.activityOffering.findMany.mockResolvedValue([])
    await upsertOffering({ activityId: "swim", spotId: "beat", description: "Olympic pool with slides" })
    await deleteOffering("o1")
    expect(db.touristSpot.update).toHaveBeenCalledTimes(2)
    expect(db.activityOffering.upsert.mock.calls[0][0].where).toEqual({ activityId_spotId: { activityId: "swim", spotId: "beat" } })
  })
})

describe("offering photos (Revision Report v2 §5.2)", () => {
  it("keeps the old single photoUrl equal to the first of photoUrls", async () => {
    const { updateOffering } = await import("@/lib/services/activity-offerings.service")
    db.activityOffering.update.mockResolvedValue({ id: "o1", spotId: "beat" })
    db.activityOffering.findMany.mockResolvedValue([])
    await updateOffering("o1", { photoUrls: ["https://x/a.jpg", "https://x/b.jpg"], whatToBring: "Towel" })
    expect(db.activityOffering.update.mock.calls[0][0].data).toEqual({ photoUrls: ["https://x/a.jpg", "https://x/b.jpg"], whatToBring: "Towel", photoUrl: "https://x/a.jpg" })
    await updateOffering("o1", { photoUrls: [] })
    expect(db.activityOffering.update.mock.calls[1][0].data.photoUrl).toBeNull()
  })
})
