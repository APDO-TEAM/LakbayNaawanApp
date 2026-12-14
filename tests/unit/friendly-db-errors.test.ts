import { describe, it, expect, vi } from "vitest"
import { friendlyDbErrors, CONNECTION_LOST_MESSAGE } from "@/lib/actions/friendly-db-errors"

const dropped = () => Object.assign(new Error("Operation has timed out"), { code: "P1008" })

describe("save actions on a dropped connection (#154)", () => {
  it("returns the clear message instead of throwing", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    const action = friendlyDbErrors(async (_x: string) => { throw dropped() })
    await expect(action("a")).resolves.toEqual({ success: false, error: CONNECTION_LOST_MESSAGE })
  })

  it("passes results and arguments through", async () => {
    const action = friendlyDbErrors(async (a: number, b: number) => ({ success: true as const, data: a + b }))
    await expect(action(2, 3)).resolves.toEqual({ success: true, data: 5 })
  })

  it("still throws other errors, including redirect()", async () => {
    await expect(friendlyDbErrors(async () => { throw new Error("Unique constraint failed") })()).rejects.toThrow("Unique")
    const redirect = Object.assign(new Error("NEXT_REDIRECT"), { digest: "NEXT_REDIRECT;replace;/admin;307;" })
    await expect(friendlyDbErrors(async () => { throw redirect })()).rejects.toBe(redirect)
  })
})
