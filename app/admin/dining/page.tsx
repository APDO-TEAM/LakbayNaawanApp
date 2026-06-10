import type { Metadata } from "next"
import Link from "next/link"
import { Plus, UtensilsCrossed } from "lucide-react"
import { getDiningEstablishments } from "@/lib/services/dining.service"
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
import { DiningStatusBadge } from "@/components/features/admin/dining/dining-status-badge"
import { DiningTableActions } from "@/components/features/admin/dining/dining-table-actions"
import { DiningFilter } from "./dining-filter"
import type { DiningStatus, MealType } from "@prisma/client"

const MEAL_LABELS: Record<MealType, string> = {
  BREAKFAST: "Breakfast",
  LUNCH: "Lunch",
  DINNER: "Dinner",
  ALL_DAY: "All Day",
  SNACKS: "Snacks",
}

export const metadata: Metadata = {
  title: "Dining Management",
  description: "Manage dining establishments in Naawan.",
}

interface DiningPageProps {
  searchParams: Promise<{
    search?: string
    status?: string
    mealType?: string
    page?: string
  }>
}

export default async function AdminDiningPage({ searchParams }: DiningPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const { establishments, total, totalPages } = await getDiningEstablishments({
    search: params.search,
    status: (params.status as DiningStatus | "ALL") ?? "ALL",
    mealType: params.mealType as MealType | undefined,
    page,
    pageSize: 20,
  })

  return (
    <div>
      <PageHeader
        title="Dining Management"
        description={`${total} dining establishment${total !== 1 ? "s" : ""} total`}
      >
        <Button
          asChild
          className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          <Link href="/admin/dining/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Establishment
          </Link>
        </Button>
      </PageHeader>

      <DiningFilter />

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {establishments.length === 0 ? (
          <EmptyState
            icon={UtensilsCrossed}
            title="No dining establishments found"
            description="Try adjusting your filters or add a new dining establishment."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600">Name</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Cuisine</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Meal Types</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Status</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Price Range</TableHead>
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
                        {item.barangay ? `${item.barangay}, ` : ""}Naawan
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {item.cuisineType ? (
                      <span className="text-sm text-stone-600">{item.cuisineType}</span>
                    ) : (
                      <span className="text-xs text-stone-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <div className="flex flex-wrap gap-1">
                      {item.mealTypes.length > 0 ? (
                        item.mealTypes.map((mt) => (
                          <Badge
                            key={mt}
                            variant="outline"
                            className="text-[10px] rounded-full bg-orange-50 text-orange-700 border-orange-200"
                          >
                            {MEAL_LABELS[mt]}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-stone-400">—</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <DiningStatusBadge status={item.status as DiningStatus} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-600">
                    {item.priceRangeMin != null || item.priceRangeMax != null ? (
                      <span>
                        ₱{item.priceRangeMin ?? "?"}
                        {item.priceRangeMax ? ` – ₱${item.priceRangeMax}` : "+"}
                      </span>
                    ) : (
                      <span className="text-xs text-stone-400">—</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <DiningTableActions
                      id={item.id}
                      name={item.name}
                      status={item.status as DiningStatus}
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
