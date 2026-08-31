import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Plus, UtensilsCrossed, Globe, MapPin } from "lucide-react"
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
  DiningMealBadges,
  DiningPriceRangeText,
} from "@/components/features/admin/dining/dining-status-badge"
import { DiningTableActions } from "@/components/features/admin/dining/dining-table-actions"
import { DiningFilter } from "./dining-filter"
import type { DiningAvailability, DiningCategory } from "@prisma/client"

export const metadata: Metadata = {
  title: "Dining Management",
  description: "Manage dining places in Naawan.",
}

interface DiningPageProps {
  searchParams: Promise<{
    search?: string
    meal?: string
    availability?: string
    page?: string
  }>
}

export default async function AdminDiningPage({ searchParams }: DiningPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const { establishments, total, totalPages } = await getDiningEstablishments({
    search: params.search,
    meal: params.meal as DiningCategory | undefined,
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
                <TableHead className="text-stone-600 w-16" />
                <TableHead className="text-stone-600">Name</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Recommended Meals</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Price Range</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Links</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Status</TableHead>
                <TableHead className="text-stone-600 w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {establishments.map((item) => (
                <TableRow key={item.id} className="hover:bg-stone-50">
                  <TableCell>
                    <div className="relative h-10 w-10 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                      {item.coverImage ? (
                        <Image src={item.coverImage} alt={item.name} fill className="object-cover" sizes="40px" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <UtensilsCrossed className="h-4 w-4 text-stone-300" />
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium text-stone-900">{item.name}</p>
                      <p className="text-xs text-stone-500 truncate max-w-[220px]">
                        {item.shortDesc}
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <DiningMealBadges meals={item.recommendedMeals as DiningCategory[]} />
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    <DiningPriceRangeText priceMin={item.priceMin} priceMax={item.priceMax} />
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <div className="flex items-center gap-2">
                      {item.facebookUrl && (
                        <a href={item.facebookUrl} target="_blank" rel="noopener noreferrer" className="text-sky-600 hover:text-sky-800" aria-label="Facebook">
                          <Globe className="h-4 w-4" />
                        </a>
                      )}
                      {item.googleMapsUrl && (
                        <a href={item.googleMapsUrl} target="_blank" rel="noopener noreferrer" className="text-emerald-600 hover:text-emerald-800" aria-label="Google Maps">
                          <MapPin className="h-4 w-4" />
                        </a>
                      )}
                      {!item.facebookUrl && !item.googleMapsUrl && <span className="text-xs text-stone-400">—</span>}
                    </div>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <DiningAvailabilityBadge availability={item.availability as DiningAvailability} />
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
