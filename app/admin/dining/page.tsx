import type { Metadata } from "next"
import Link from "next/link"
import { Plus, UtensilsCrossed } from "lucide-react"
import { getDiningEstablishments } from "@/lib/services/dining.service"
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
import {
  DiningAvailabilityBadge,
  DiningCategoryBadge,
  DiningPriceBadge,
} from "@/components/features/admin/dining/dining-status-badge"
import { DiningTableActions } from "@/components/features/admin/dining/dining-table-actions"
import { DiningFilter } from "./dining-filter"
import type { DiningAvailability, DiningCategory, DiningPriceRange } from "@prisma/client"

export const metadata: Metadata = {
  title: "Dining Management",
  description: "Manage dining places in Naawan.",
}

interface DiningPageProps {
  searchParams: Promise<{
    search?: string
    category?: string
    priceRange?: string
    availability?: string
    page?: string
  }>
}

export default async function AdminDiningPage({ searchParams }: DiningPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const { establishments, total, totalPages } = await getDiningEstablishments({
    search: params.search,
    category: params.category as DiningCategory | undefined,
    priceRange: params.priceRange as DiningPriceRange | undefined,
    availability: (params.availability as DiningAvailability | "ALL") ?? "ALL",
    page,
    pageSize: 20,
  })

  return (
    <div>
      <PageHeader
        title="Dining Management"
        description={`${total} dining place${total !== 1 ? "s" : ""} total`}
      >
        <Button
          asChild
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Link href="/admin/dining/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Dining Place
          </Link>
        </Button>
      </PageHeader>

      <DiningFilter />

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {establishments.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No dining places found"
            description="Try adjusting your filters or add a new dining place."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600">Name</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Category</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Price</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Status</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Location</TableHead>
                <TableHead className="text-stone-600 w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {establishments.map((item) => (
                <TableRow key={item.id} className="hover:bg-stone-50">
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium text-stone-900">{item.name}</p>
                      <p className="text-xs text-stone-500 truncate max-w-[220px]">
                        {item.shortDesc}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <DiningCategoryBadge category={item.category as DiningCategory} />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <DiningPriceBadge priceRange={item.priceRange as DiningPriceRange} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <DiningAvailabilityBadge availability={item.availability as DiningAvailability} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-500">
                    <span className="text-xs truncate max-w-[160px] block">
                      {item.barangay ? `${item.barangay}, ` : ""}Naawan
                    </span>
                  </TableCell>
                  <TableCell>
                    <DiningTableActions
                      id={item.id}
                      name={item.name}
                      availability={item.availability as DiningAvailability}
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
