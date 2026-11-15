// Tourist Account notification groups (#177 §11), read from where each notification leads
export const TOURIST_NOTIFICATION_GROUPS = ["itineraries", "saved", "events", "account"] as const
export type TouristNotificationGroup = (typeof TOURIST_NOTIFICATION_GROUPS)[number]

export const GROUP_LABELS: Record<TouristNotificationGroup, string> = {
  itineraries: "Itineraries",
  saved: "Saved Places",
  events: "Events",
  account: "Account",
}

export function notificationGroup(link: string | null): TouristNotificationGroup {
  if (!link) return "account"
  if (link.startsWith("/itinerary") || link.startsWith("/account/plans") || link.startsWith("/account/history")) return "itineraries"
  if (link.startsWith("/account/spots") || link.startsWith("/account/saved")) return "saved"
  if (link.startsWith("/account/events")) return "events"
  return "account"
}
