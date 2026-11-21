import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { TransportRouteForm } from "@/components/features/admin/transport-routes/transport-route-form"
import { getSpotOptions } from "@/lib/services/tourist-spots.service"
import { TRANSPORT_TYPES } from "@/lib/validations/transport-route.schema"

export const metadata: Metadata = {
  title: "Add Transportation Route",
  description: "Register a new point-to-point transportation fare.",
}

// "Set Fare" from Routes Needing Fare Information opens this with From/To (and type) filled in (#134)
export default async function NewTransportRoutePage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; type?: string }> }) {
  const [spots, { from, to, type }] = await Promise.all([getSpotOptions(), searchParams])
  const known = (id?: string) => (id && spots.some((s) => s.id === id) ? id : undefined)
  const t = TRANSPORT_TYPES.find((x) => x === type)
  const defaultValues = {
    fromSpotId: known(from),
    toSpotIds: known(to) ? [known(to)!] : undefined,
    transportTypes: t ? [t] : undefined,
  }

  return (
    <div>
      <PageHeader
        title="Add Transportation Route"
        description="Manage transportation routes and fares between destinations."
       />

      <TransportRouteForm mode="create" spots={spots} defaultValues={Object.fromEntries(Object.entries(defaultValues).filter(([, v]) => v))} />
    </div>
  )
}
