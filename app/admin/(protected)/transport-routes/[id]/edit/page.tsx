import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { PageHeader } from "@/components/shared/page-header"
import { TransportRouteForm } from "@/components/features/admin/transport-routes/transport-route-form"
import { getTransportRouteById } from "@/lib/services/transport-route.service"
import { getSpotOptions } from "@/lib/services/tourist-spots.service"

interface EditTransportRoutePageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EditTransportRoutePageProps): Promise<Metadata> {
  const { id } = await params
  const route = await getTransportRouteById(id)
  return { title: route ? `Edit: ${route.fromSpot.name} → ${route.toSpot.name}` : "Edit Route" }
}

export default async function EditTransportRoutePage({ params }: EditTransportRoutePageProps) {
  const { id } = await params
  const [route, spots] = await Promise.all([
    getTransportRouteById(id),
    getSpotOptions(),
  ])

  if (!route) notFound()

  const defaultValues = {
    fromSpotId: route.fromSpotId,
    toSpotIds: [route.toSpotId],
    transportTypes: [route.transportType],
    fare: route.fare,
    isBidirectional: route.isBidirectional,
    isActive: route.isActive,
  }

  return (
    <div>
      <PageHeader
        title={`Edit: ${route.fromSpot.name} → ${route.toSpot.name}`}
        description="Update this transportation route."
       />

      <TransportRouteForm mode="edit" routeId={id} defaultValues={defaultValues} spots={spots} />
    </div>
  )
}
