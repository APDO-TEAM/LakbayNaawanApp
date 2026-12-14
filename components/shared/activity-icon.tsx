import { createElement } from "react"
import { activityIcon } from "@/lib/constants/activity-icons"

/** Renders the icon chosen for an official activity (Activity.icon key). */
export function ActivityIcon({ icon, className }: { icon: string | null | undefined; className?: string }) {
  return createElement(activityIcon(icon), { className, "aria-hidden": true })
}
