import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { RouteFaresForm } from "@/components/features/admin/transport-routes/route-fares-form"
import { getRouteGroupOf } from "@/lib/services/transport-route.service"

interface EditTransportRoutePageProps { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: EditTransportRoutePageProps): Promise<Metadata> {
  const g = await getRouteGroupOf((await params).id)
  return { title: g ? `Edit: ${g.fromSpot.name} → ${g.toSpot.name}` : "Edit Route" }
}

/** Edit one grouped route (#405): each ride type's own fare, direction and status */
export default async function EditTransportRoutePage({ params }: EditTransportRoutePageProps) {
  const { id } = await params
  const g = await getRouteGroupOf(id)
  if (!g) notFound()
  return (
    <div>
      <PageHeader title={`Edit: ${g.fromSpot.name} → ${g.toSpot.name}`} description="Update the fare of each transport type on this route." />
      <RouteFaresForm from={g.fromSpot} to={g.toSpot} fares={g.fares} reverseTypes={g.reverseTypes} />
    </div>
  )
}
