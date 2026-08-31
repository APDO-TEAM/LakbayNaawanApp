import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { DriverForm } from "@/components/features/admin/drivers/driver-form"

export const metadata: Metadata = {
  title: "Add Driver",
  description: "Add a new driver for tourist bookings.",
}

export default function NewDriverPage() {
  return (
    <div>
      <PageHeader
        title="Add Driver"
        description="Register a new driver available for tourist bookings."
      >
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/admin/drivers">
            <ChevronLeft className="mr-1 h-4 w-4" />
            Back to Drivers
          </Link>
        </Button>
      </PageHeader>

      <DriverForm mode="create" />
    </div>
  )
}
