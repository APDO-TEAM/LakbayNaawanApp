import { describe, it, expect, vi } from "vitest"
import { isConnectionLost, retryReadOnce, READ_OPERATIONS } from "@/lib/db/retry"

describe("read retry on a dropped connection (#152)", () => {
  it("recognises dropped-connection errors, including wrapped driver errors", () => {
    expect(isConnectionLost(new Error("Query read timeout"))).toBe(true)
    expect(isConnectionLost(new Error("Connection terminated unexpectedly"))).toBe(true)
    expect(isConnectionLost({ message: "Invalid `prisma.user.findMany()` invocation", driverAdapterError: { cause: { kind: "DatabaseNotReachable" }, message: "DatabaseNotReachable" } })).toBe(true)
    expect(isConnectionLost(Object.assign(new Error("x"), { cause: Object.assign(new Error("read ECONNRESET"), {}) }))).toBe(true)
  })

  it("recognises the SocketTimeout Prisma raised during the e2e run (P1008)", () => {
    const driver = Object.assign(new Error("SocketTimeout"), { cause: { kind: "SocketTimeout" } })
    const prismaError = Object.assign(new Error("Invalid `prisma.touristSpot.findUnique()` invocation:\n\nOperation has timed out"), {
      code: "P1008", meta: { modelName: "TouristSpot", driverAdapterError: driver },
    })
    expect(isConnectionLost(prismaError)).toBe(true)
    // by the code alone, and by the wrapped driver error alone
    expect(isConnectionLost({ code: "P1008", message: "x" })).toBe(true)
    expect(isConnectionLost({ message: "x", meta: { driverAdapterError: { message: "y", cause: { kind: "SocketTimeout" } } } })).toBe(true)
  })

  it("leaves other errors alone", () => {
    expect(isConnectionLost(new Error("Unique constraint failed on the fields: (`email`)"))).toBe(false)
    expect(isConnectionLost(new Error("No record was found for a query."))).toBe(false)
    expect(isConnectionLost(null)).toBe(false)
    expect(isConnectionLost({ code: "P2002", message: "Unique constraint failed" })).toBe(false)
    expect(isConnectionLost({ code: "P2025", message: "Record to update not found." })).toBe(false)
  })

  it("tries once more after a dropped connection and returns the second result", async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error("Query read timeout")).mockResolvedValueOnce(["row"])
    const onRetry = vi.fn()
    await expect(retryReadOnce(run, onRetry)).resolves.toEqual(["row"])
    expect(run).toHaveBeenCalledTimes(2)
    expect(onRetry).toHaveBeenCalledOnce()
  })

  it("retries only once", async () => {
    const run = vi.fn().mockRejectedValue(new Error("Connection terminated unexpectedly"))
    await expect(retryReadOnce(run)).rejects.toThrow("Connection terminated")
    expect(run).toHaveBeenCalledTimes(2)
  })

  it("does not retry other errors", async () => {
    const run = vi.fn().mockRejectedValue(new Error("No record was found for a query."))
    await expect(retryReadOnce(run)).rejects.toThrow("No record")
    expect(run).toHaveBeenCalledOnce()
  })

  it("covers reads only, never writes", () => {
    for (const op of ["findMany", "findUnique", "findFirst", "count", "aggregate", "groupBy"]) expect(READ_OPERATIONS.has(op)).toBe(true)
    for (const op of ["create", "createMany", "update", "updateMany", "upsert", "delete", "deleteMany"]) expect(READ_OPERATIONS.has(op)).toBe(false)
  })
})
