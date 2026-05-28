import { describe, it, expect } from "vitest"
import { rateLimit } from "@/lib/security/rate-limit"

describe("rateLimit", () => {
  it("allows requests within the limit", () => {
    const config = { windowMs: 60_000, max: 3 }
    const id = `test-${Date.now()}`

    const r1 = rateLimit(id, config)
    expect(r1.allowed).toBe(true)
    expect(r1.remaining).toBe(2)

    const r2 = rateLimit(id, config)
    expect(r2.allowed).toBe(true)
    expect(r2.remaining).toBe(1)

    const r3 = rateLimit(id, config)
    expect(r3.allowed).toBe(true)
    expect(r3.remaining).toBe(0)
  })

  it("blocks requests exceeding the limit", () => {
    const config = { windowMs: 60_000, max: 2 }
    const id = `test-block-${Date.now()}`

    rateLimit(id, config)
    rateLimit(id, config)

    const r3 = rateLimit(id, config)
    expect(r3.allowed).toBe(false)
    expect(r3.remaining).toBe(0)
  })

  it("uses separate counters for different identifiers", () => {
    const config = { windowMs: 60_000, max: 1 }
    const id1 = `user1-${Date.now()}`
    const id2 = `user2-${Date.now()}`

    const r1 = rateLimit(id1, config)
    const r2 = rateLimit(id2, config)

    expect(r1.allowed).toBe(true)
    expect(r2.allowed).toBe(true)
  })
})
