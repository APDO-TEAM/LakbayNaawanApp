// A read that failed because its database connection dropped is tried once more;
// the pool has already discarded that connection, so the retry gets a fresh one (#152).
// Writes are never retried here: the first try may already have saved.

export const READ_OPERATIONS = new Set([
  "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy",
])

const CONNECTION_LOST = /Query read timeout|SocketTimeout|Operation has timed out|DatabaseNotReachable|Connection terminated|ECONNRESET|ETIMEDOUT|EPIPE|server closed the connection|Can't reach database server|connection.*(closed|lost)/i
// Prisma's codes for an unreachable server, a timed-out connection and a closed connection
const CONNECTION_CODES = new Set(["P1001", "P1002", "P1008", "P1017"])

/** True when the error means the connection dropped (not a bad query, missing record, etc.). */
export function isConnectionLost(err: unknown): boolean {
  const parts: unknown[] = [err]
  for (let i = 0; i < parts.length && i < 12; i++) {
    const e = parts[i] as { message?: unknown; code?: unknown; kind?: unknown; cause?: unknown; meta?: { driverAdapterError?: unknown }; driverAdapterError?: unknown } | null
    if (!e || typeof e !== "object") continue
    if (typeof e.code === "string" && CONNECTION_CODES.has(e.code)) return true
    for (const text of [e.message, e.kind]) if (typeof text === "string" && CONNECTION_LOST.test(text)) return true
    // Prisma wraps the driver's error (an Error, so it must be read, not JSON-stringified)
    parts.push(e.cause, e.driverAdapterError, e.meta?.driverAdapterError)
  }
  return false
}

export async function retryReadOnce<T>(run: () => Promise<T>, onRetry?: (err: unknown) => void): Promise<T> {
  try {
    return await run()
  } catch (err) {
    if (!isConnectionLost(err)) throw err
    onRetry?.(err)
    return run()
  }
}
