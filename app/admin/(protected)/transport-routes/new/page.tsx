import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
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
      >
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/transport-routes">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Routes
          </Link>
        </Button>
      </PageHeader>

      <TransportRouteForm mode="create" spots={spots} />
    </div>
  )
}
