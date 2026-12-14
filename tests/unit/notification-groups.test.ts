import { describe, expect, it } from "vitest"
import { groupNotifications, notificationKind, notificationTime } from "@/lib/utils/notification-groups"

const now = new Date("2026-11-24T06:00:00Z") // 2:00 PM in the Philippines
describe("#282 notification groups", () => {
  it("New = unread, then Today and Earlier by Philippine day", () => {
    const items = [
      { id: "a", isRead: false, createdAt: new Date("2026-11-20T00:00:00Z") },
      { id: "b", isRead: true, createdAt: new Date("2026-11-23T17:00:00Z") }, // Nov 24, 1:00 AM PH
      { id: "c", isRead: true, createdAt: new Date("2026-11-23T15:00:00Z") }, // Nov 23, 11:00 PM PH
    ]
    expect(groupNotifications(items, now).map((g) => [g.label, g.items.map((i) => i.id)])).toEqual([["New", ["a"]], ["Today", ["b"]], ["Earlier", ["c"]]])
    expect(groupNotifications([], now)).toEqual([])
  })
  it("kinds from the link", () => {
    expect(notificationKind("/admin/applications?highlight=1")).toBe("application")
    expect(notificationKind("/admin/tourism-feedback")).toBe("tourism-feedback")
    expect(notificationKind("/manager/visitors")).toBe("visitor")
    expect(notificationKind("/manager/dining/feedback")).toBe("dining")
    expect(notificationKind("/admin/activities?highlight=2")).toBe("activity")
    expect(notificationKind("/manager/accommodations/feedback")).toBe("stay")
    expect(notificationKind("/manager/feedback")).toBe("review")
    expect(notificationKind(null)).toBe("general")
  })
  it("short times", () => {
    expect(notificationTime(new Date(now.getTime() - 20_000), now)).toBe("Just now")
    expect(notificationTime(new Date(now.getTime() - 2 * 60_000), now)).toBe("2m ago")
    expect(notificationTime(new Date(now.getTime() - 3 * 3600_000), now)).toBe("3h ago")
    expect(notificationTime(new Date("2026-11-23T02:32:00Z"), now)).toMatch(/^Yesterday at 10:32\sAM$/)
    expect(notificationTime(new Date("2026-11-22T11:46:00Z"), now)).toMatch(/^Nov 22, 2026 at 7:46\sPM$/)
  })
})
