import type { Metadata } from "next"
import { notFound } from "next/navigation"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { getDriverById } from "@/lib/services/driver.service"
import { DriverForm } from "@/components/features/admin/drivers/driver-form"
import type { DriverAvailability } from "@prisma/client"

interface EditDriverPageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: EditDriverPageProps): Promise<Metadata> {
  const { id } = await params
  const driver = await getDriverById(id)
  return { title: driver ? `Edit: ${driver.name}` : "Edit Driver" }
}

export default async function EditDriverPage({ params }: EditDriverPageProps) {
  const { id } = await params
  const driver = await getDriverById(id)

  if (!driver) notFound()

  const defaultValues = {
    name: driver.name,
    phone: driver.phone ?? undefined,
    vehicleType: driver.vehicleType,
    vehiclePlate: driver.vehiclePlate ?? undefined,
    feePerDay: driver.feePerDay,
    availability: driver.availability as DriverAvailability,
    notes: driver.notes ?? undefined,
  }

  return (
    <div>
      <PageHeader
        title={`Edit: ${driver.name}`}
        description="Update driver details."
      >
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/drivers">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Drivers
          </Link>
        </Button>
      </PageHeader>

      <DriverForm mode="edit" driverId={id} defaultValues={defaultValues} />
    </div>
  )
}
