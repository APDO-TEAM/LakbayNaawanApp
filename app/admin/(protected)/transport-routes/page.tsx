import type { Metadata } from "next"
import Link from "next/link"
import { Plus, Route as RouteIcon } from "lucide-react"
import { getTransportRoutes } from "@/lib/services/transport-route.service"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { TransportRouteActions } from "@/components/features/admin/transport-routes/transport-route-actions"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"

export const metadata: Metadata = {
  title: "Transportation Fare Routes",
  description: "Manage transportation routes and fares between destinations.",
}

interface PageProps {
  searchParams: Promise<{ search?: string; page?: string }>
}

export default async function TransportRoutesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const { routes, total, totalPages } = await getTransportRoutes({
    search: params.search,
    page,
    pageSize: 20,
  })

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/admin/transport-routes?${p.toString()}`
  }

  return (
    <div>
      <PageHeader
        title="Transportation Fare Routes"
        description={`${total} route${total !== 1 ? "s" : ""} registered. Instead of assigning transport costs based on a driver, the system calculates transportation based on the actual route between destinations.`}
      >
        <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          <Link href="/admin/transport-routes/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Route
          </Link>
        </Button>
      </PageHeader>

      <form className="max-w-sm mb-6" action="/admin/transport-routes" method="GET">
        <Input name="search" placeholder="Search by destination…" defaultValue={params.search ?? ""} />
      </form>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {routes.length === 0 ? (
          <EmptyState
            icon={RouteIcon}
            title="No routes yet"
            description="Add a route to start pricing transportation between destinations."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>From Location</TableHead>
                <TableHead>To Location</TableHead>
                <TableHead>Transport Type</TableHead>
                <TableHead>Fare</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {routes.map((route) => (
                <TableRow key={route.id} className="hover:bg-stone-50">
                  <TableCell className="text-sm font-medium text-stone-900">{route.fromSpot.name}</TableCell>
                  <TableCell className="text-sm font-medium text-stone-900">{route.toSpot.name}</TableCell>
                  <TableCell>
                    <span className="text-xs font-semibold rounded-full px-2.5 py-1 bg-sky-50 text-sky-700 border border-sky-200">
                      {TRANSPORT_TYPE_LABELS[route.transportType]}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm font-semibold text-stone-900">₱{route.fare.toLocaleString()}</TableCell>
                  <TableCell>
                    <span className={`text-xs font-semibold rounded-full px-2.5 py-1 border ${route.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"}`}>
                      {route.isActive ? "Active" : "Inactive"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right">
                    <TransportRouteActions id={route.id} isActive={route.isActive} label={`${route.fromSpot.name} → ${route.toSpot.name}`} />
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
            {page > 1 && <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={buildUrl({ page: String(page - 1) })}>Previous</Link></Button>}
            {page < totalPages && <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={buildUrl({ page: String(page + 1) })}>Next</Link></Button>}
          </div>
        </div>
      )}
    </div>
  )
}
