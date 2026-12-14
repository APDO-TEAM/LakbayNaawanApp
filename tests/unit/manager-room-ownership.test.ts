import { describe, it, expect, vi, beforeEach } from "vitest"

const updateRoomType = vi.fn()
const deleteRoomType = vi.fn()
const findFirst = vi.fn()
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }))
vi.mock("@/lib/auth/require-manager", () => ({ requireManager: vi.fn().mockResolvedValue({ user: { id: "mgr1" } }) }))
// The manager really does own accommodation "mine"…
vi.mock("@/lib/auth/ownership", () => ({ verifyAccommodationOwnership: vi.fn().mockResolvedValue(true) }))
vi.mock("@/lib/db/prisma", () => ({ prisma: { roomType: { findFirst } } }))
vi.mock("@/lib/services/accommodations.service", () => ({ updateRoomType, deleteRoomType }))
vi.mock("@/lib/services/audit.service", () => ({ writeAuditLog: vi.fn() }))
vi.mock("@/lib/services/storage.service", () => ({ deleteImage: vi.fn(), uploadImage: vi.fn() }))

const { managerUpdateRoomTypeAction, managerDeleteRoomTypeAction } = await import("@/app/manager/(protected)/accommodations/actions")

beforeEach(() => vi.clearAllMocks())

describe("manager room actions check the room belongs to the owned accommodation", () => {
  it("refuses to edit another accommodation's room", async () => {
    findFirst.mockResolvedValue(null) // …but the room id is from someone else's resort
    const r = await managerUpdateRoomTypeAction("someone-elses-room", "mine", { pricePerNight: 1 })
    expect(r).toEqual({ success: false, error: "Unauthorized." })
    expect(findFirst).toHaveBeenCalledWith({ where: { id: "someone-elses-room", accommodationId: "mine" }, select: { id: true, imageUrls: true } })
    expect(updateRoomType).not.toHaveBeenCalled()
  })

  it("refuses to delete another accommodation's room", async () => {
    findFirst.mockResolvedValue(null)
    const r = await managerDeleteRoomTypeAction("someone-elses-room", "mine")
    expect(r.success).toBe(false)
    expect(deleteRoomType).not.toHaveBeenCalled()
  })

  it("updates the manager's own room", async () => {
    findFirst.mockResolvedValue({ id: "room1", imageUrls: [] })
    const r = await managerUpdateRoomTypeAction("room1", "mine", { bedCount: 1, bedType: "Queen" })
    expect(r.success).toBe(true)
    expect(updateRoomType).toHaveBeenCalledWith("room1", expect.objectContaining({ bedCount: 1, bedType: "Queen" }))
  })
})
