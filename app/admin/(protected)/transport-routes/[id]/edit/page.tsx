import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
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
    toSpotId: route.toSpotId,
    transportType: route.transportType,
    fare: route.fare,
    isActive: route.isActive,
  }

  return (
    <div>
      <PageHeader
        title={`Edit: ${route.fromSpot.name} → ${route.toSpot.name}`}
        description="Update this transportation route."
      >
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/transport-routes">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Routes
          </Link>
        </Button>
      </PageHeader>

      <TransportRouteForm mode="edit" routeId={id} defaultValues={defaultValues} spots={spots} />
    </div>
  )
}
