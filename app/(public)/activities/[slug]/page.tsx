import { permanentRedirect } from "next/navigation"

// "Where to go boating" lived in the removed Activities directory (#161); tourists now find
// Things to Do on each tourist spot, so old links open Tourist Spots.
export default function ActivityRedirect() {
  permanentRedirect("/destinations")
}
