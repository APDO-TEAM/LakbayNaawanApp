import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Plus, Hotel, BedDouble } from "lucide-react"
import { getAccommodations } from "@/lib/services/accommodations.service"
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
import { SpotStatusBadge } from "@/components/features/admin/destinations/spot-status-badge"
import { AccommodationTableActions } from "@/components/features/admin/accommodations/accommodation-table-actions"
import type { SpotStatus } from "@/types/spot"
import type { AccommodationStatus } from "@prisma/client"

type AccommodationItem = Awaited<ReturnType<typeof getAccommodations>>["accommodations"][number]

export const metadata: Metadata = {
  title: "Accommodations",
  description: "Manage accommodations in Naawan.",
}

interface AccommodationsPageProps {
  searchParams: Promise<{ search?: string; status?: string; page?: string }>
}

export default async function AdminAccommodationsPage({ searchParams }: AccommodationsPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const { accommodations, total, totalPages } = await getAccommodations({
    search: params.search,
    status: (params.status as AccommodationStatus | "ALL") ?? "ALL",
    page,
    pageSize: 20,
  })

  return (
    <div>
      <PageHeader
        title="Accommodations"
        description={`${total} accommodation${total !== 1 ? "s" : ""} total`}
      >
        <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          <Link href="/admin/accommodations/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Accommodation
          </Link>
        </Button>
      </PageHeader>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {accommodations.length === 0 ? (
          <EmptyState
            icon={Hotel}
            title="No accommodations found"
            description="Add your first accommodation listing to get started."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600 w-16" />
                <TableHead className="text-stone-600">Name</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Room Types</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Status</TableHead>
                <TableHead className="text-stone-600 w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {accommodations.map((item: AccommodationItem) => (
                <TableRow key={item.id} className="hover:bg-stone-50">
                  <TableCell>
                    <div className="relative h-10 w-10 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                      {item.coverImage ? (
                        <Image src={item.coverImage} alt={item.name} fill className="object-cover" sizes="40px" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Hotel className="h-4 w-4 text-stone-300" />
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium text-stone-900">{item.name}</p>
                      <p className="text-xs text-stone-500 truncate max-w-[220px]">
                        {item.barangay ? `${item.barangay}, ` : ""}Naawan
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {item.roomTypes.length === 0 ? (
                      <span className="text-xs text-stone-400">—</span>
                    ) : (
                      <div className="flex items-center gap-1.5 text-xs text-stone-600">
                        <BedDouble className="h-3.5 w-3.5 text-stone-400" />
                        {item.roomTypes.length} type{item.roomTypes.length !== 1 ? "s" : ""}
                        {" "}from ₱{Math.min(...item.roomTypes.map((r) => r.pricePerNight))}/night
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <SpotStatusBadge status={item.status as SpotStatus} />
                  </TableCell>
                  <TableCell>
                    <AccommodationTableActions id={item.id} name={item.name} slug={item.slug} status={item.status} />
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
                <Link href={`?${new URLSearchParams({ ...params, page: String(page - 1) })}`}>Previous</Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href={`?${new URLSearchParams({ ...params, page: String(page + 1) })}`}>Next</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
