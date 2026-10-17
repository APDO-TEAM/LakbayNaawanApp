import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { requireManager } from "@/lib/auth/require-manager"
import { MyEstablishmentsView, type EstablishmentFilter } from "@/components/features/manager/establishments/my-establishments-view"

const FILTERS: Record<string, { filter: EstablishmentFilter; title: string }> = {
  "tourist-spots": { filter: "tourist-spots", title: "Tourist Spots" },
  dining: { filter: "dining", title: "Dining Establishments" },
  accommodations: { filter: "accommodations", title: "Accommodations" },
}

export async function generateMetadata({ params }: { params: Promise<{ type: string }> }): Promise<Metadata> {
  return { title: FILTERS[(await params).type]?.title ?? "My Establishments" }
}

/** My Establishments filtered to one type (sidebar sub-items). */
export default async function MyEstablishmentsTypePage({ params }: { params: Promise<{ type: string }> }) {
  const session = await requireManager()
  const f = FILTERS[(await params).type]
  if (!f) notFound()
  return <MyEstablishmentsView filter={f.filter} email={session.user.email} />
}
