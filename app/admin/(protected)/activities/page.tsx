import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { Plus, Sparkles } from "lucide-react"
import { getActivityListings } from "@/lib/services/activities.service"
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
import { ActivityTableActions } from "@/components/features/admin/activities/activity-table-actions"

type ActivityItem = Awaited<ReturnType<typeof getActivityListings>>["activities"][number]

export const metadata: Metadata = {
  title: "Activities",
  description: "Manage browsable activities in Naawan.",
}

interface ActivitiesPageProps {
  searchParams: Promise<{ search?: string; page?: string }>
}

export default async function AdminActivitiesPage({ searchParams }: ActivitiesPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const { activities, total, totalPages } = await getActivityListings({
    search: params.search,
    page,
    pageSize: 20,
  })

  return (
    <div>
      <PageHeader title="Activities" description={`${total} activit${total !== 1 ? "ies" : "y"} total`}>
        <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          <Link href="/admin/activities/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Activity
          </Link>
        </Button>
      </PageHeader>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {activities.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="No activities found"
            description="Add a browsable activity listing to get started."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600 w-16" />
                <TableHead className="text-stone-600">Name</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Price</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Destination</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Status</TableHead>
                <TableHead className="text-stone-600 w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {activities.map((item: ActivityItem) => (
                <TableRow key={item.id} className="hover:bg-stone-50">
                  <TableCell>
                    <div className="relative h-10 w-10 rounded-lg overflow-hidden bg-stone-100 shrink-0">
                      {item.coverImage ? (
                        <Image src={item.coverImage} alt={item.name} fill className="object-cover" sizes="40px" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <Sparkles className="h-4 w-4 text-stone-300" />
                        </div>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <p className="text-sm font-medium text-stone-900">{item.name}</p>
                    {item.scheduleInfo && <p className="text-xs text-stone-500 truncate max-w-[220px]">{item.scheduleInfo}</p>}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">
                    {item.price != null ? `₱${item.price}` : <span className="text-xs text-stone-400">—</span>}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-600">
                    {item.associatedSpot?.name ?? <span className="text-xs text-stone-400">—</span>}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Badge
                      variant="outline"
                      className={`text-xs rounded-full ${item.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-stone-50 text-stone-500"}`}
                    >
                      {item.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <ActivityTableActions id={item.id} name={item.name} slug={item.slug} isActive={item.isActive} />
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
