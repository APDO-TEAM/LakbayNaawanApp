import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { BackButton } from "@/components/shared/back-button"
import { PageHeader } from "@/components/shared/page-header"
import { TransportRouteForm } from "@/components/features/admin/transport-routes/transport-route-form"
import { getRouteGroupOf, getRouteKeys, getRouteSpotOptions } from "@/lib/services/transport-route.service"

interface EditTransportRoutePageProps { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: EditTransportRoutePageProps): Promise<Metadata> {
  const g = await getRouteGroupOf((await params).id)
  return { title: g ? `Edit: ${g.fromSpot.name} → ${g.toSpot.name}` : "Edit Route" }
}

/** Edit one grouped row (#380): its ride types, fare, direction and status */
export default async function EditTransportRoutePage({ params }: EditTransportRoutePageProps) {
  const { id } = await params
  const [g, spots, existing] = await Promise.all([getRouteGroupOf(id), getRouteSpotOptions(), getRouteKeys()])
  if (!g) notFound()
  return (
    <div>
      <BackButton href="/admin/transport-routes" label="Transport Fare Routes" />
      <PageHeader title={`Edit: ${g.fromSpot.name} → ${g.toSpot.name}`} description="Update this transportation route." />
      <TransportRouteForm mode="edit" spots={spots} existing={existing} group={{ ids: g.ids, fromName: g.fromSpot.name, toName: g.toSpot.name }}
        defaults={{ transportTypes: g.transportTypes, fare: g.fare, isBidirectional: g.isBidirectional, isActive: g.isActive }} />
    </div>
  )
}
