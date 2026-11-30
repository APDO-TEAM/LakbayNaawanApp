import type { Metadata } from "next"
import Link from "next/link"
import { Plus, Route as RouteIcon } from "lucide-react"
import { getMissingFareRoutes, getRouteGroups, getRouteSpotOptions } from "@/lib/services/transport-route.service"
import { estimateTravelMinutes } from "@/lib/services/itinerary-timeline"
import { cn } from "@/lib/utils"
import { PageHeader } from "@/components/shared/page-header"
import { Pagination } from "@/components/shared/pagination"
import { Button } from "@/components/ui/button"
import { EmptyState } from "@/components/shared/empty-state"
import { RouteFilters } from "@/components/features/admin/transport-routes/route-filters"
import { RouteGroupActions } from "@/components/features/admin/transport-routes/route-group-actions"
import { MissingFaresTable } from "@/components/features/admin/transport-routes/missing-fares-table"
import { SHOWN_ROUTE_TYPES, TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { haversineKm } from "@/lib/utils/geo"

export const metadata: Metadata = {
  title: "Transportation Fare Routes",
  description: "Manage transportation routes and fares between destinations.",
}

interface PageProps { searchParams: Promise<{ search?: string; page?: string; tab?: string; from?: string; to?: string; type?: string }> }

const PAGE_SIZE = 10

/**
 * Transportation Fare Routes (#380): Active Routes, Routes Needing Fare Information and Deactivated Routes,
 * each with search, From, To and Transport Type filters and pages. Every fare with the same From and To
 * is one row (#405). Phones show each row as a card, so nothing scrolls sideways.
 */
export default async function TransportRoutesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const asked = Math.max(1, Number(params.page ?? "1") || 1)
  const tab = params.tab === "missing" ? "missing" : params.tab === "deactivated" ? "deactivated" : "active"
  const type = SHOWN_ROUTE_TYPES.find((t) => t === params.type)
  const filters = { search: params.search, from: params.from, to: params.to, type }

  const [active, deactivated, missingAll, spots] = await Promise.all([
    getRouteGroups({ ...filters, isActive: true, page: tab === "active" ? asked : 1, pageSize: PAGE_SIZE }),
    getRouteGroups({ ...filters, isActive: false, page: tab === "deactivated" ? asked : 1, pageSize: PAGE_SIZE }),
    getMissingFareRoutes(),
    getRouteSpotOptions(),
  ])
  const q = params.search?.trim().toLowerCase()
  const missing = missingAll.filter((m) => (!q || `${m.fromSpot.name} ${m.toSpot.name}`.toLowerCase().includes(q))
    && (!params.from || m.fromSpotId === params.from) && (!params.to || m.toSpotId === params.to) && (!type || m.transportType === type))
  const missingPages = Math.max(1, Math.ceil(missing.length / PAGE_SIZE))
  const list = tab === "deactivated" ? deactivated : active
  const page = tab === "missing" ? Math.min(asked, missingPages) : list.page
  const shownMissing = missing.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const totalPages = tab === "missing" ? missingPages : list.totalPages
  const total = tab === "missing" ? missing.length : list.total
  const typeOptions = SHOWN_ROUTE_TYPES.map((t) => ({ value: t, label: TRANSPORT_TYPE_LABELS[t] }))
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
        <div className="rounded-2xl border border-stone-200 bg-white">
          {list.groups.length === 0 ? (
            <EmptyState icon={RouteIcon} title={tab === "deactivated" ? "No deactivated routes" : "No routes match"} description={tab === "deactivated" ? "Deactivated fare routes appear here, ready to be reactivated." : "Add a route, or change the filters."} className="py-12" />
          ) : (
            // The roles keep it a table for screen readers while phones show cards
            <table role="table" className="block w-full text-sm md:table md:table-fixed" aria-label={tab === "deactivated" ? "Deactivated routes" : "Active routes"}>
              <thead role="rowgroup" className="hidden text-left text-[#202520] md:table-header-group">
                <tr role="row" className="[&>th]:bg-[#E8F5EE]/70 [&>th]:px-3 [&>th]:py-3">
                  <th role="columnheader" className="w-[17%] rounded-tl-2xl xl:w-[16%]">From Location</th><th role="columnheader" className="w-[17%] xl:w-[16%]">To Location</th>
                  <th role="columnheader" className="w-[24%] xl:w-[23%]">Transport Types &amp; Fare</th><th role="columnheader" className="w-[16%] xl:w-[15%]">Distance · Time</th>
                  <th role="columnheader" className="hidden w-[10%] xl:table-cell">Direction</th><th role="columnheader" >Status</th>
                  <th role="columnheader" className="w-14 rounded-tr-2xl"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody role="rowgroup" className="block divide-y divide-stone-100 md:table-row-group">
                {list.groups.map((g) => {
                  const label = `${g.fromSpot.name} → ${g.toSpot.name}`
                  const mixed = new Set(g.fares.map((f) => f.isBidirectional)).size > 1
                  // Tablets and small laptops show the direction under the distance
                  const direction = mixed ? "Varies" : g.fares[0].isBidirectional ? "Both ways" : "One way"
                  return (
                    <tr role="row" key={g.key} aria-label={label} className="relative flex flex-wrap items-center gap-x-3 gap-y-2 p-4 pr-14 hover:bg-stone-50 md:table-row md:p-0 md:[&>td]:px-3 md:[&>td]:py-3 md:[&>td]:align-middle">
                      <td role="cell" className="w-full break-words font-medium text-[#202520] md:w-auto">{g.fromSpot.name}</td>
                      <td role="cell" className="w-full break-words font-medium text-[#202520] before:text-stone-400 before:content-['→_'] md:w-auto md:before:content-none">{g.toSpot.name}</td>
                      <td role="cell" className="w-full md:w-auto">
                        <ul aria-label="Transport types and fares" className="flex flex-wrap gap-1.5">
                          {g.fares.map((f) => (
                            <li key={f.id} className="whitespace-nowrap rounded-full border border-[#cfe9da] bg-[#E8F5EE] px-2.5 py-0.5 text-xs font-semibold text-[#115C35]">
                              {TRANSPORT_TYPE_LABELS[f.transportType]} – ₱{f.fare.toLocaleString(undefined, { minimumFractionDigits: Number.isInteger(f.fare) ? 0 : 2, maximumFractionDigits: 2 })}{mixed && !f.isBidirectional ? " (one way)" : ""}
                            </li>
                          ))}
                        </ul>
                      </td>
                      <td role="cell" className="text-stone-600">{distance(g.fromSpot, g.toSpot)}<span className="hidden text-xs text-stone-500 md:block xl:hidden">{direction}</span></td>
                      <td role="cell" className="text-stone-600 md:hidden xl:table-cell">{direction}</td>
                      <td role="cell">
                        <span className={cn("rounded-full border px-2 py-1 text-xs font-semibold", tab === "active" ? "border-[#cfe9da] bg-[#E8F5EE] text-[#115C35]" : "border-stone-200 bg-stone-100 text-stone-600")}>{tab === "active" ? "Active" : "Deactivated"}</span>
                      </td>
                      <td role="cell" className="absolute right-3 top-3 text-right md:static">
                        <RouteGroupActions fares={g.fares.map((f) => ({ id: f.id, name: TRANSPORT_TYPE_LABELS[f.transportType] }))} isActive={tab === "active"} label={label} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} total={total} pageSize={PAGE_SIZE} noun={["route", "routes"]} href={(n) => href({ page: String(n) })} />
    </div>
  )
}
