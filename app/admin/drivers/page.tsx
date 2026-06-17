import type { Metadata } from "next"
import Link from "next/link"
import { Plus, Car } from "lucide-react"
import { getDrivers } from "@/lib/services/driver.service"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { DriverAvailabilityBadge } from "@/components/features/admin/drivers/driver-availability-badge"
import { DriverTableActions } from "@/components/features/admin/drivers/driver-table-actions"
import type { DriverAvailability } from "@prisma/client"

export const metadata: Metadata = {
  title: "Driver Management",
  description: "Manage drivers available for tourist bookings.",
}

interface DriversPageProps {
  searchParams: Promise<{
    search?: string
    availability?: string
    page?: string
  }>
}

export default async function AdminDriversPage({ searchParams }: DriversPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const { drivers, total, totalPages } = await getDrivers({
    search: params.search,
    availability: (params.availability as DriverAvailability | "ALL") ?? "ALL",
    page,
    pageSize: 20,
  })

  return (
    <div>
      <PageHeader
        title="Driver Management"
        description={`${total} driver${total !== 1 ? "s" : ""} total`}
      >
        <Button
          asChild
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Link href="/admin/drivers/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Driver
          </Link>
        </Button>
      </PageHeader>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {drivers.length === 0 ? (
          <EmptyState
            icon={Car}
            title="No drivers found"
            description="Add a driver to make them available for tourist bookings."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600">Name</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Vehicle</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Plate</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Fee/Day</TableHead>
                <TableHead className="text-stone-600">Status</TableHead>
                <TableHead className="text-stone-600 w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {drivers.map((driver) => (
                <TableRow key={driver.id} className="hover:bg-stone-50">
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium text-stone-900">{driver.name}</p>
                      {driver.phone && (
                        <p className="text-xs text-stone-500">{driver.phone}</p>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-700">
                    {driver.vehicleType}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-500">
                    {driver.vehiclePlate ?? "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-700">
                    ₱{driver.feePerDay.toLocaleString()}
                  </TableCell>
                  <TableCell>
                    <DriverAvailabilityBadge availability={driver.availability as DriverAvailability} />
                  </TableCell>
                  <TableCell>
                    <DriverTableActions
                      id={driver.id}
                      name={driver.name}
                      availability={driver.availability as DriverAvailability}
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm text-stone-500">
          <p>Page {page} of {totalPages} ({total} total)</p>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href={`?${new URLSearchParams({ ...params, page: String(page - 1) })}`}>
                  Previous
                </Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href={`?${new URLSearchParams({ ...params, page: String(page + 1) })}`}>
                  Next
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
