import type { Metadata } from "next"
import Link from "next/link"
import { ChevronLeft, ChevronRight, Plus, Route as RouteIcon } from "lucide-react"
import { getMissingFareRoutes, getRouteGroups, getRouteSpotOptions } from "@/lib/services/transport-route.service"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import { RouteFilters } from "@/components/features/admin/transport-routes/route-filters"
import { RouteGroupActions } from "@/components/features/admin/transport-routes/route-group-actions"
import { MissingFaresTable } from "@/components/features/admin/transport-routes/missing-fares-table"
import { TRANSPORT_TYPE_LABELS, TRANSPORT_TYPES } from "@/lib/validations/transport-route.schema"
import { haversineKm } from "@/lib/utils/geo"
import { isSampleRecord } from "@/lib/demo-records"

export const metadata: Metadata = {
  title: "Transportation Fare Routes",
  description: "Manage transportation routes and fares between destinations.",
}

type TransportType = (typeof TRANSPORT_TYPES)[number]
interface PageProps { searchParams: Promise<{ search?: string; page?: string; tab?: string; from?: string; to?: string; type?: string }> }

const PAGE_SIZE = 10

/**
 * Transportation Fare Routes (#380): Active Routes, Routes Needing Fare Information and Deactivated Routes,
 * each with search, From, To and Transport Type filters and pages. Ride types with the same start,
 * destination, fare, direction and status are one row.
 */
export default async function TransportRoutesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page ?? "1") || 1)
  const tab = params.tab === "missing" ? "missing" : params.tab === "deactivated" ? "deactivated" : "active"
  const type = TRANSPORT_TYPES.find((t) => t === params.type) as TransportType | undefined
  const filters = { search: params.search, from: params.from, to: params.to, type }

  const [active, deactivated, missingAll, spots] = await Promise.all([
    getRouteGroups({ ...filters, isActive: true, page: tab === "active" ? page : 1, pageSize: PAGE_SIZE }),
    getRouteGroups({ ...filters, isActive: false, page: tab === "deactivated" ? page : 1, pageSize: PAGE_SIZE }),
    getMissingFareRoutes(),
    getRouteSpotOptions(),
  ])
  const q = params.search?.trim().toLowerCase()
  const missing = missingAll.filter((m) => (!q || `${m.fromSpot.name} ${m.toSpot.name}`.toLowerCase().includes(q))
    && (!params.from || m.fromSpotId === params.from) && (!params.to || m.toSpotId === params.to) && (!type || m.transportType === type))
  const missingPages = Math.max(1, Math.ceil(missing.length / PAGE_SIZE))
  const shownMissing = missing.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const list = tab === "deactivated" ? deactivated : active
  const totalPages = tab === "missing" ? missingPages : list.totalPages
  const total = tab === "missing" ? missing.length : list.total
  const typeOptions = (["MOTORCYCLE", "BAJAJ", "HABAL_HABAL", "TRICYCLE", "WALKING"] as TransportType[]).map((t) => ({ value: t, label: TRANSPORT_TYPE_LABELS[t] }))
  const spot = new Map(spots.map((s) => [s.id, s]))
  const distance = (a?: { lat: number; lng: number } | null, b?: { lat: number; lng: number } | null, km?: number | null) => {
    const d = km ?? (a && b ? haversineKm(a.lat, a.lng, b.lat, b.lng) : null)
    return d != null ? `~${d.toFixed(1)} km · ~${estimateTravelMinutes(d)} min` : "—"
  }

  function href(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/admin/transport-routes${p.size ? `?${p}` : ""}`
  }

  const tabs = [
    { key: "active", label: "Active Routes", count: active.total, href: href({ tab: undefined, page: undefined }) },
    { key: "missing", label: "Routes Needing Fare Information", count: missing.length, href: href({ tab: "missing", page: undefined }) },
    { key: "deactivated", label: "Deactivated Routes", count: deactivated.total, href: href({ tab: "deactivated", page: undefined }) },
  ]

  return (
    <div>
      <PageHeader title="Transportation Fare Routes" description="Manage transportation routes and fares between destinations.">
        <Button asChild className="rounded-xl bg-[#115C35] text-white hover:bg-[#0d4a2a]">
          <Link href="/admin/transport-routes/new"><Plus className="mr-2 h-4 w-4" />Add Route</Link>
        </Button>
      </PageHeader>

      <nav aria-label="Fare route lists" className="mb-5 flex flex-wrap gap-1 border-b border-stone-200">
        {tabs.map((t) => (
          <Link key={t.key} href={t.href} aria-current={tab === t.key ? "page" : undefined}
            className={cn("-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors",
              tab === t.key ? "border-[#115C35] text-[#115C35]" : "border-transparent text-stone-500 hover:text-stone-800")}>
            {t.label}
            <span className={cn("rounded-full px-2 py-0.5 text-xs", t.key === "missing" && t.count > 0 ? "bg-amber-100 text-amber-800" : "bg-stone-100 text-stone-600")}>{t.count}</span>
          </Link>
        ))}
      </nav>

      <RouteFilters spots={spots.map((s) => ({ id: s.id, name: s.name }))} types={typeOptions} />

      {tab === "missing" ? (
        shownMissing.length === 0
          ? <div className="rounded-2xl border border-stone-200 bg-white"><EmptyState icon={RouteIcon} title={missingAll.length ? "No routes match these filters" : "Every itinerary route has a fare"} description="Routes used in generated itineraries without a registered fare appear here." className="py-12" /></div>
          : <MissingFaresTable key={shownMissing.map((m) => m.id).join()} rows={shownMissing.map((m) => ({
              id: m.id, fromSpotId: m.fromSpotId, toSpotId: m.toSpotId, fromName: m.fromSpot.name, toName: m.toSpot.name,
              distance: distance(spot.get(m.fromSpotId), spot.get(m.toSpotId), m.distanceKm), transportType: m.transportType,
            }))} />
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white">
          {list.groups.length === 0 ? (
            <EmptyState icon={RouteIcon} title={tab === "deactivated" ? "No deactivated routes" : "No routes match"} description={tab === "deactivated" ? "Deactivated fare routes appear here, ready to be reactivated." : "Add a route, or change the filters."} className="py-12" />
          ) : (
            <table className="w-full min-w-[900px] text-sm" aria-label={tab === "deactivated" ? "Deactivated routes" : "Active routes"}>
              <thead className="bg-[#E8F5EE]/70 text-left text-[#202520]">
                <tr>
                  <th className="px-4 py-3">From Location</th><th className="px-4 py-3">To Location</th><th className="px-4 py-3">Transport Types</th>
                  <th className="px-4 py-3">Fare</th><th className="px-4 py-3">Distance · Time</th><th className="px-4 py-3">Direction</th>
                  <th className="px-4 py-3">Status</th><th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {list.groups.map((g) => (
                  <tr key={g.key} aria-label={`${g.fromSpot.name} → ${g.toSpot.name}`} className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-medium text-[#202520]">{g.fromSpot.name}</td>
                    <td className="px-4 py-3 font-medium text-[#202520]">{g.toSpot.name}</td>
                    <td className="px-4 py-3">
                      <ul aria-label="Transport types" className="flex flex-wrap gap-1.5">
                        {g.transportTypes.map((t) => <li key={t} className="rounded-full border border-[#cfe9da] bg-[#E8F5EE] px-2.5 py-0.5 text-xs font-semibold text-[#115C35]">{TRANSPORT_TYPE_LABELS[t]}</li>)}
                      </ul>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-[#202520]">
                      ₱{g.fare.toLocaleString()}
                      {/* Demo database only: a seeded sample fare, not an official rate (#222) */}
                      {g.ids.some(isSampleRecord) && <span title="Sample fare from the demo seeder, not an official rate" className="ml-2 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Estimated</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-stone-600">{distance(g.fromSpot, g.toSpot)}</td>
                    <td className="px-4 py-3 text-stone-600">{g.isBidirectional ? "Both ways" : "One way"}</td>
                    <td className="px-4 py-3">
                      <span className={cn("rounded-full border px-2.5 py-1 text-xs font-semibold", g.isActive ? "border-[#cfe9da] bg-[#E8F5EE] text-[#115C35]" : "border-stone-200 bg-stone-100 text-stone-600")}>{g.isActive ? "Active" : "Deactivated"}</span>
                    </td>
                    <td className="px-4 py-3 text-right"><RouteGroupActions ids={g.ids} isActive={g.isActive} label={`${g.fromSpot.name} → ${g.toSpot.name}`} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {total > 0 && (
        <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-stone-600">
          <p>Showing {(Math.min(page, totalPages) - 1) * PAGE_SIZE + 1}–{Math.min(Math.min(page, totalPages) * PAGE_SIZE, total)} of {total} route{total === 1 ? "" : "s"}</p>
          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <Link aria-label="Previous page" aria-disabled={page <= 1} href={href({ page: String(Math.max(1, page - 1)) })} className={cn("rounded-lg border border-stone-200 p-2", page <= 1 && "pointer-events-none opacity-40")}><ChevronLeft className="h-4 w-4" /></Link>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
                <Link key={n} href={href({ page: String(n) })} aria-current={n === page ? "page" : undefined}
                  className={cn("min-w-9 rounded-lg border px-3 py-1.5 text-center font-semibold", n === page ? "border-[#115C35] bg-[#115C35] text-white" : "border-stone-200 text-stone-700 hover:bg-stone-50")}>{n}</Link>
              ))}
              <Link aria-label="Next page" aria-disabled={page >= totalPages} href={href({ page: String(Math.min(totalPages, page + 1)) })} className={cn("rounded-lg border border-stone-200 p-2", page >= totalPages && "pointer-events-none opacity-40")}><ChevronRight className="h-4 w-4" /></Link>
            </div>
          )}
        </nav>
      )}
    </div>
  )
}
