import type { Metadata } from "next"
import Link from "next/link"
import { Plus, MapPin, BadgeCheck } from "lucide-react"
import { getSpots } from "@/lib/services/tourist-spots.service"
import { getCategories } from "@/lib/services/categories.service"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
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
import { SpotTableActions } from "@/components/features/admin/destinations/spot-table-actions"
import { DestinationsFilter } from "./destinations-filter"
import type { SpotStatus } from "@/types/spot"

type SpotListItem = Awaited<ReturnType<typeof getSpots>>["spots"][number]

export const metadata: Metadata = {
  title: "Tourist Spots",
  description: "Manage tourist spots in Naawan.",
}

interface DestinationsPageProps {
  searchParams: Promise<{
    search?: string
    status?: string
    categoryId?: string
    page?: string
  }>
}

export default async function AdminDestinationsPage({
  searchParams,
}: DestinationsPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const [{ spots, total, totalPages }, categories] = await Promise.all([
    getSpots({
      search: params.search,
      status: (params.status as SpotStatus | "ALL") ?? "ALL",
      categoryId: params.categoryId,
      page,
      pageSize: 20,
    }),
    getCategories(true),
  ])

  return (
    <div>
      <PageHeader
        title="Tourist Spots"
        description={`${total} destination${total !== 1 ? "s" : ""} total`}
      >
        <Button
          asChild
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Link href="/admin/destinations/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Spot
          </Link>
        </Button>
      </PageHeader>

      <DestinationsFilter categories={categories} />

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {spots.length === 0 ? (
          <EmptyState
            icon={MapPin}
            title="No tourist spots found"
            description="Try adjusting your filters or add a new tourist spot."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600">Name</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Category</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Status</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Featured</TableHead>
                <TableHead className="text-stone-600 hidden xl:table-cell">Manager</TableHead>
                <TableHead className="text-stone-600 w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {spots.map((spot: SpotListItem) => (
                <TableRow key={spot.id} className="hover:bg-stone-50">
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium text-stone-900 flex items-center gap-1.5">
                        {spot.name}
                        {spot.isCertified && (
                          <BadgeCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        )}
                      </p>
                      <p className="text-xs text-stone-500 truncate max-w-[220px]">
                        {spot.barangay ? `${spot.barangay}, ` : ""}Naawan
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {spot.category ? (
                      <Badge
                        variant="outline"
                        className="text-xs rounded-full"
                        style={{
                          backgroundColor: spot.category.color + "18",
                          color: spot.category.color,
                          borderColor: spot.category.color + "40",
                        }}
                      >
                        {spot.category.name}
                      </Badge>
                    ) : (
                      <span className="text-xs text-stone-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <SpotStatusBadge status={spot.status as SpotStatus} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {spot.featured ? (
                      <Badge className="rounded-full text-xs bg-amber-100 text-amber-700 border-amber-200" variant="outline">
                        Featured
                      </Badge>
                    ) : (
                      <span className="text-xs text-stone-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-sm text-stone-500">
                    {spot.manager ? (
                      <div>
                        <p className="text-xs font-medium text-stone-700">{spot.manager.name}</p>
                        <p className="text-xs text-stone-400">{spot.manager.email}</p>
                      </div>
                    ) : (
                      <span className="text-xs text-stone-400">Unassigned</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <SpotTableActions
                      id={spot.id}
                      name={spot.name}
                      slug={spot.slug}
                      status={spot.status as SpotStatus}
                      isCertified={spot.isCertified}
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
          <p>
            Page {page} of {totalPages} ({total} total)
          </p>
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
