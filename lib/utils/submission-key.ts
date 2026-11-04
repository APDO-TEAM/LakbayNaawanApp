/** A key for one form submission: kept when Submit is pressed again, replaced after it saves (#155). */
export function newSubmissionKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID()
  // Plain-http pages (e.g. a phone on the LAN) have no randomUUID
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-${Math.random().toString(36).slice(2, 12)}`
}
