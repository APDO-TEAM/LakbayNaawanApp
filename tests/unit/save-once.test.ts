import { describe, it, expect, vi } from "vitest"
import { saveOnce, submissionKey, isUniqueViolation } from "@/lib/db/save-once"

const dropped = () => Object.assign(new Error("Operation has timed out"), { code: "P1008" })
const unique = () => Object.assign(new Error("Unique constraint failed on the fields: (`submissionKey`)"), { code: "P2002" })

// A tiny in-memory table keyed by submission key
function table() {
  const rows = new Map<string, { id: number }>()
  let next = 1
  return {
    rows,
    find: vi.fn(async (k: string) => rows.get(k) ?? null),
    insert: (k: string) => { const r = { id: next++ }; rows.set(k, r); return r },
  }
}

describe("saving a submission exactly once (#155)", () => {
  it("accepts only plausible keys", () => {
    expect(submissionKey("6f1c2d3e-aaaa-bbbb-cccc-1234567890ab")).toBeTruthy()
    for (const bad of [undefined, 12, "", "short", "has space in it!", "x".repeat(65)]) expect(submissionKey(bad)).toBeUndefined()
  })

  it("saves normally the first time", async () => {
    const t = table()
    const { record, alreadySaved } = await saveOnce("key-00000001", t.find, async () => t.insert("key-00000001"))
    expect(record).toEqual({ id: 1 })
    expect(alreadySaved).toBe(false)
    expect(t.rows.size).toBe(1)
  })

  it("returns the saved record when Submit is pressed again with the same key", async () => {
    const t = table()
    t.insert("key-00000001")
    const create = vi.fn()
    const { record, alreadySaved } = await saveOnce("key-00000001", t.find, create)
    expect(record).toEqual({ id: 1 })
    expect(alreadySaved).toBe(true)
    expect(create).not.toHaveBeenCalled()
  })

  it("connection drops AFTER the row was written → returns it, no second row", async () => {
    const t = table()
    const create = vi.fn(async () => { t.insert("key-00000001"); throw dropped() })
    const { record } = await saveOnce("key-00000001", t.find, create)
    expect(record).toEqual({ id: 1 })
    expect(create).toHaveBeenCalledOnce()
    expect(t.rows.size).toBe(1)
  })

  it("connection drops BEFORE the row was written → saves it once more", async () => {
    const t = table()
    const create = vi.fn().mockRejectedValueOnce(dropped()).mockImplementationOnce(async () => t.insert("key-00000001"))
    const { record, alreadySaved } = await saveOnce("key-00000001", t.find, create)
    expect(record).toEqual({ id: 1 })
    expect(alreadySaved).toBe(false)
    expect(create).toHaveBeenCalledTimes(2)
    expect(t.rows.size).toBe(1)
  })

  it("two requests with the same key at once → the loser returns the winner's row", async () => {
    const t = table()
    const create = vi.fn(async () => { t.insert("key-00000001"); throw unique() })
    const { record, alreadySaved } = await saveOnce("key-00000001", t.find, create)
    expect(record).toEqual({ id: 1 })
    expect(alreadySaved).toBe(true)
  })

  it("other errors are not retried", async () => {
    const t = table()
    const create = vi.fn().mockRejectedValue(new Error("Foreign key constraint failed"))
    await expect(saveOnce("key-00000001", t.find, create)).rejects.toThrow("Foreign key")
    expect(create).toHaveBeenCalledOnce()
  })

  it("without a key it just saves (old clients)", async () => {
    const create = vi.fn(async () => ({ id: 9 }))
    const find = vi.fn()
    await expect(saveOnce(undefined, find, create)).resolves.toEqual({ record: { id: 9 }, alreadySaved: false })
    expect(find).not.toHaveBeenCalled()
  })

  it("recognises unique violations", () => {
    expect(isUniqueViolation(unique())).toBe(true)
    expect(isUniqueViolation(dropped())).toBe(false)
  })
})
