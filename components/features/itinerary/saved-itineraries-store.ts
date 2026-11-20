/**
 * The private keys of the itineraries this browser saved (#241, #242). No account: the keys live in
 * this browser, and a recovery link (/itinerary/saved?keys=…) brings them to another device.
 */
export type SavedEntry = { key: string; name: string; savedAt: string }

const STORE = "ln-saved-itineraries"

export function readSavedItineraries(): SavedEntry[] {
  try {
    const v = JSON.parse(localStorage.getItem(STORE) ?? "[]")
    return Array.isArray(v) ? v.filter((e) => e && typeof e.key === "string") : []
  } catch {
    return []
  }
}

function write(list: SavedEntry[]) {
  try { localStorage.setItem(STORE, JSON.stringify(list.slice(0, 50))) } catch { /* private mode: nothing kept */ }
}

export function rememberSavedItinerary(e: SavedEntry) {
  write([e, ...readSavedItineraries().filter((x) => x.key !== e.key)])
}

export function forgetSavedItinerary(key: string) {
  write(readSavedItineraries().filter((x) => x.key !== key))
}

/** Keys from a recovery link are added to this browser's list. */
export function importSavedKeys(keys: string[]) {
  const have = readSavedItineraries()
  const add = keys.filter((k) => /^[a-z0-9]{10,40}$/i.test(k) && !have.some((h) => h.key === k)).map((key) => ({ key, name: "", savedAt: new Date().toISOString() }))
  if (add.length) write([...add, ...have])
  return add.length
}

export const recoveryLink = (origin: string, list: SavedEntry[]) => `${origin}/itinerary/saved?keys=${list.map((e) => e.key).join(".")}`
