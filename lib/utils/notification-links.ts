// Notifications are sent to admins and the establishment's manager alike, so a
// link is stored once and translated to the clicking user's own panel.
const PAIRS: [admin: string, manager: string][] = [
  ["/admin/feedback", "/manager/feedback"],
  ["/admin/accommodation-feedback", "/manager/accommodations/feedback"],
  ["/admin/dining-feedback", "/manager/dining/feedback"],
  ["/admin/visitors", "/manager/visitors"],
  ["/admin/notifications", "/manager/notifications"],
]

export function linkForPanel(link: string, panel: "admin" | "manager"): string {
  const path = link.split(/[?#]/, 1)[0]
  const tail = link.slice(path.length)
  for (const [a, m] of PAIRS) {
    if (panel === "manager" && path === a) return m + tail
    if (panel === "admin" && path === m) return a + tail
  }
  return link
}

/** Window event fired after notifications are marked read, so the header bell re-counts. */
export const NOTIFICATIONS_CHANGED = "notifications-changed"

/**
 * "?highlight=<id>#fb-<id>": the feedback page marks and scrolls to that review (Revision Report v3 §11).
 * `scope` names the establishment (e.g. { accommodationId }), so a manager of several opens the right one's reviews.
 */
export const highlightQuery = (id: string, scope: Record<string, string> = {}) =>
  `?${new URLSearchParams({ highlight: id, ...scope })}#fb-${id}`
