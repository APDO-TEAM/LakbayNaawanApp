import { permanentRedirect } from "next/navigation"
import { findPublicThingToDoByCategory } from "@/lib/services/activity-offerings.service"

// Things to Do have no categories any more (#246): old "<category> at <spot>" links open the
// spot's approved activity of that old category, or the tourist spot itself.
export default async function OldActivityAtSpotRedirect({ params }: { params: Promise<{ slug: string; spot: string }> }) {
  const { slug, spot } = await params
  const o = await findPublicThingToDoByCategory(slug, spot)
  permanentRedirect(o ? `/destinations/${spot}/things-to-do/${o.id}` : `/destinations/${spot}#things-to-do`)
}
