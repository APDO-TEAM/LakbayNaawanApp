import { redirect } from "next/navigation"

// Renamed to Events Ads (Revision Report v3 §12.1); keep old links working.
export default function ActivityAdsRedirect() {
  redirect("/admin/events-ads")
}
