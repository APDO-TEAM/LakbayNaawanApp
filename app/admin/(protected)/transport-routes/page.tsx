import type { Metadata } from "next"
import Link from "next/link"
import { Plus, Route as RouteIcon } from "lucide-react"
import { getTransportRoutes, getMissingFareRoutes } from "@/lib/services/transport-route.service"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { TransportRouteActions } from "@/components/features/admin/transport-routes/transport-route-actions"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { haversineKm } from "@/lib/utils/geo"
import { isSampleRecord } from "@/lib/demo-records"

export const metadata: Metadata = {
  title: "Transportation Fare Routes",
  description: "Manage transportation routes and fares between destinations.",
}

interface PageProps {
  searchParams: Promise<{ search?: string; page?: string; tab?: string }>
}

export default async function TransportRoutesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  // #333: Active Routes and Deactivated Routes are separate tabs
  const tab = params.tab === "missing" ? "missing" : params.tab === "deactivated" ? "deactivated" : "registered"

  const [{ routes, total, totalPages }, missing, activeCount, deactivatedCount] = await Promise.all([
    getTransportRoutes({ search: params.search, page, pageSize: 20, isActive: tab !== "deactivated" }),
    getMissingFareRoutes(),
    getTransportRoutes({ pageSize: 1, isActive: true }).then((r) => r.total),
    getTransportRoutes({ pageSize: 1, isActive: false }).then((r) => r.total),
  ])

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/admin/transport-routes?${p.toString()}`
  }

  return (
    <div>
      <PageHeader
        title="Transportation Fare Routes"
        description={`${activeCount} active route${activeCount !== 1 ? "s" : ""}. Instead of assigning transport costs based on a driver, the system calculates transportation based on the actual route between destinations.`}
      >
        <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          <Link href="/admin/transport-routes/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Route
          </Link>
        </Button>
      </PageHeader>

      <nav aria-label="Fare route lists" className="mb-5 flex gap-1 border-b border-stone-200">
        {[
          { key: "registered", label: "Active Routes", count: activeCount, href: "/admin/transport-routes" },
          { key: "deactivated", label: "Deactivated Routes", count: deactivatedCount, href: "/admin/transport-routes?tab=deactivated" },
          { key: "missing", label: "Routes Needing Fare Information", count: missing.length, href: "/admin/transport-routes?tab=missing" },
        ].map((t) => (
          <Link key={t.key} href={t.href} aria-current={tab === t.key ? "page" : undefined}
            className={cn("-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
              tab === t.key ? "border-emerald-600 text-emerald-800" : "border-transparent text-stone-500 hover:text-stone-800")}>
            {t.label}
            <span className={cn("rounded-full px-2 py-0.5 text-xs", t.key === "missing" && t.count > 0 ? "bg-amber-100 text-amber-800" : "bg-stone-100 text-stone-600")}>{t.count}</span>
          </Link>
        ))}
      </nav>

      {tab === "missing" ? (
        <section aria-label="Routes Needing Fare Information">
          <p className="mb-4 text-sm text-stone-500">Legs used in generated itineraries that have no registered fare yet — tourists see &ldquo;Fare Not Registered&rdquo; for these. Set a fare to move a route to Registered Fare Routes.</p>
          <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
            {missing.length === 0 ? (
              <EmptyState icon={RouteIcon} title="Every itinerary route has a fare" description="Routes used in generated itineraries without a registered fare appear here." className="py-12" />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="bg-stone-50 hover:bg-stone-50">
                    <TableHead>From Location</TableHead>
                    <TableHead>To Location</TableHead>
                    <TableHead>Distance</TableHead>
                    <TableHead>Estimated Travel Time</TableHead>
                    <TableHead>Transport Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {missing.map((m) => (
                    <TableRow key={m.id} className="hover:bg-stone-50">
                      <TableCell className="text-sm font-medium text-stone-900">{m.fromSpot.name}</TableCell>
                      <TableCell className="text-sm font-medium text-stone-900">{m.toSpot.name}</TableCell>
                      <TableCell className="text-sm text-stone-600">{m.distanceKm != null ? `${m.distanceKm.toFixed(1)} km` : "—"}</TableCell>
                      <TableCell className="text-sm text-stone-600">~{estimateTravelMinutes(m.distanceKm)} min</TableCell>
                      <TableCell className="text-sm text-stone-600">{m.transportType ? TRANSPORT_TYPE_LABELS[m.transportType] : "—"}</TableCell>
                      <TableCell>
                        <span className="text-xs font-semibold rounded-full px-2.5 py-1 border bg-amber-50 text-amber-800 border-amber-200">Not Registered</span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button asChild size="sm" className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white">
                          <Link href={`/admin/transport-routes/new?from=${m.fromSpotId}&to=${m.toSpotId}${m.transportType ? `&type=${m.transportType}` : ""}`}>Set Fare</Link>
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </section>
      ) : (
      <>
      <form className="max-w-sm mb-6" action="/admin/transport-routes" method="GET">
        {tab === "deactivated" && <input type="hidden" name="tab" value="deactivated" />}
        <Input name="search" placeholder="Search by destination…" defaultValue={params.search ?? ""} />
      </form>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {routes.length === 0 ? (
          <EmptyState
            icon={RouteIcon}
            title={tab === "deactivated" ? "No deactivated routes" : "No routes yet"}
            description={tab === "deactivated" ? "Deactivated fare routes appear here, ready to be reactivated." : "Add a route to start pricing transportation between destinations."}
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
                <TableHead>Distance · Time</TableHead>
                <TableHead>Direction</TableHead>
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
                  <TableCell className="text-sm font-semibold text-stone-900 whitespace-nowrap">
                    ₱{route.fare.toLocaleString()}
                    {/* Demo database only: a seeded sample fare, not an official rate (#222) */}
                    {isSampleRecord(route.id) && (
                      <span title="Sample fare from the demo seeder, not an official rate" className="ml-2 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Estimated</span>
                    )}
                  </TableCell>
                  <TableCell className="text-sm text-stone-600 whitespace-nowrap">
                    {(() => {
                      // Straight-line distance between the two places, and the ride time the itinerary uses for it
                      const km = haversineKm(route.fromSpot.lat, route.fromSpot.lng, route.toSpot.lat, route.toSpot.lng)
                      return `~${km.toFixed(1)} km · ~${estimateTravelMinutes(km)} min`
                    })()}
                  </TableCell>
                  <TableCell className="text-sm text-stone-600">{route.isBidirectional ? "Both ways" : "One way"}</TableCell>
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
      </>
      )}
    </div>
  )
}
