import { describe, it, expect } from "vitest"
import { linkForPanel, highlightQuery } from "@/lib/utils/notification-links"

describe("linkForPanel", () => {
  const q = highlightQuery("abc123")
  it("sends managers to their own review pages, keeping the highlight", () => {
    expect(linkForPanel(`/admin/dining-feedback${q}`, "manager")).toBe(`/manager/dining/feedback${q}`)
    expect(linkForPanel(`/admin/accommodation-feedback${q}`, "manager")).toBe(`/manager/accommodations/feedback${q}`)
    expect(linkForPanel(`/admin/feedback${q}`, "manager")).toBe(`/manager/feedback${q}`)
  })
  it("sends admins to admin pages", () => {
    expect(linkForPanel("/manager/visitors", "admin")).toBe("/admin/visitors")
    expect(linkForPanel(`/admin/feedback${q}`, "admin")).toBe(`/admin/feedback${q}`)
  })
  it("leaves other links alone", () => {
    expect(linkForPanel("/admin/applications/xyz", "admin")).toBe("/admin/applications/xyz")
    expect(linkForPanel("/admin/dining-feedback-extra", "manager")).toBe("/admin/dining-feedback-extra")
  })
  it("builds the highlight query and anchor", () => {
    expect(q).toBe("?highlight=abc123#fb-abc123")
    // A manager of several inns opens the reviewed one's page (#165)
    expect(highlightQuery("abc123", { accommodationId: "inn2" })).toBe("?highlight=abc123&accommodationId=inn2#fb-abc123")
  })
})
