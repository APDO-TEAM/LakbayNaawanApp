import { permanentRedirect } from "next/navigation"

// The standalone Activities directory is gone (#161): Things to Do are on each tourist spot,
// and events have their own page (#158). Old links land on Events.
export default function ActivitiesRedirect() {
  permanentRedirect("/events")
}
