import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { TransportRouteForm } from "@/components/features/admin/transport-routes/transport-route-form"
import { getSpotOptions } from "@/lib/services/tourist-spots.service"

export const metadata: Metadata = {
  title: "Add Transportation Route",
  description: "Register a new point-to-point transportation fare.",
}

export default async function NewTransportRoutePage() {
  const spots = await getSpotOptions()

  return (
    <div>
      <PageHeader
        title="Add Transportation Route"
        description="Manage transportation routes and fares between destinations."
       />

      <TransportRouteForm mode="create" spots={spots} />
    </div>
  )
}
