import { isConnectionLost } from "@/lib/db/retry"

// Saves a form submission exactly once (#155). The form sends a key that stays the same when
// the user presses Submit again; it is stored with the record (unique). So:
//  - Submit pressed again after a save that went through → the saved record is returned.
//  - The connection drops mid-save → look the key up: saved? return it : save once more.
// Writes are otherwise never retried (#152), because without a key a retry could save twice.

const KEY = /^[A-Za-z0-9-]{8,64}$/

/** The browser's submission key, or undefined when it isn't a plausible one. */
export function submissionKey(value: unknown): string | undefined {
  return typeof value === "string" && KEY.test(value) ? value : undefined
}

export function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: unknown; message?: unknown } | null
  return !!e && (e.code === "P2002" || (typeof e.message === "string" && /Unique constraint/i.test(e.message)))
}

export async function saveOnce<T>(
  key: string | undefined,
  find: (key: string) => Promise<T | null>,
  create: () => Promise<T>
): Promise<{ record: T; alreadySaved: boolean }> {
  if (!key) return { record: await create(), alreadySaved: false }

  const earlier = await find(key)
  if (earlier) return { record: earlier, alreadySaved: true }

  try {
    return { record: await create(), alreadySaved: false }
  } catch (err) {
    const lost = isConnectionLost(err)
    if (!lost && !isUniqueViolation(err)) throw err
    // Saved before the connection dropped, or by a second request with the same key?
    const saved = await find(key)
    if (saved) return { record: saved, alreadySaved: !lost }
    if (!lost) throw err
    return { record: await create(), alreadySaved: false }
  }
}
