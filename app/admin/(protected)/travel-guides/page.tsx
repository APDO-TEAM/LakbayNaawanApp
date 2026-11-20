import type { Metadata } from "next"
import Link from "next/link"
import { Plus, Signpost } from "lucide-react"
import { getSpotTravelGuides, getTravelGuideFormOptions } from "@/lib/services/spot-travel-guide.service"
import { fareLabel } from "@/lib/utils/travel-guide-fares"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { isSampleRecord } from "@/lib/demo-records"
import { TRANSPORT_TYPE_LABELS } from "@/lib/validations/transport-route.schema"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { TravelGuideRowActions } from "@/components/features/admin/travel-guides/travel-guide-row-actions"

export const metadata: Metadata = {
  title: "Travel Guide",
  description: "Step-by-step rides from Naawan Bus Terminal to each tourist spot.",
}

interface PageProps {
  searchParams: Promise<{ search?: string; spot?: string; page?: string }>
}

// Travel Guide Management (#163): one guide per tourist spot, shown on the spot's page (#164)
export default async function TravelGuidesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Math.max(1, Number(params.page ?? "1") || 1)
  const [{ guides, total, totalPages }, { spots }] = await Promise.all([
    getSpotTravelGuides({ search: params.search, spotId: params.spot || undefined, page }),
    getTravelGuideFormOptions(),
  ])
  const buildUrl = (overrides: Record<string, string | undefined>) => {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/admin/travel-guides?${p.toString()}`
  }

  return (
    <div>
      <PageHeader title="Travel Guide" description={`${total} guide${total !== 1 ? "s" : ""}. How to get from Naawan Bus Terminal to each tourist spot — shown on that spot's page.`}>
        <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          <Link href="/admin/travel-guides/new"><Plus className="mr-2 h-4 w-4" />Add Travel Guide</Link>
        </Button>
      </PageHeader>

      <form action="/admin/travel-guides" method="GET" className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Input name="search" placeholder="Search tourist spot…" defaultValue={params.search ?? ""} className="sm:max-w-xs" />
        <select name="spot" aria-label="Tourist spot" defaultValue={params.spot ?? ""} className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm sm:max-w-xs">
          <option value="">All tourist spots</option>
          {spots.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <Button type="submit" variant="outline" className="rounded-xl">Filter</Button>
      </form>

      <div className="overflow-hidden overflow-x-auto rounded-2xl border border-stone-200 bg-white">
        {guides.length === 0 ? (
          <EmptyState icon={Signpost} title="No travel guides yet" description="Add a guide so tourists know which rides to take from Naawan Bus Terminal." className="py-12" />
        ) : (
          <Table aria-label="Travel guides">
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Tourist Spot</TableHead>
                <TableHead>Transportation</TableHead>
                <TableHead>Total Fare</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {guides.map((g) => (
                <TableRow key={g.id} className="hover:bg-stone-50">
                  <TableCell className="text-sm font-medium text-stone-900">
                    {g.spot.name}
                    {/* Demo database only: a guide made by the demo seeder (#223) */}
                    {isSampleRecord(g.id) && <span title="Made by the demo seeder from the fare routes and the spot's location" className="ml-2 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">Sample</span>}
                  </TableCell>
                  <TableCell className="text-sm text-stone-600">{[...new Set(g.steps.map((s) => TRANSPORT_TYPE_LABELS[s.transportType]))].join(" / ")}</TableCell>
                  <TableCell className={g.totalFare == null ? "text-sm text-amber-700" : "text-sm font-semibold text-stone-900"}>{fareLabel(g.totalFare)}</TableCell>
                  <TableCell>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${g.isActive ? "border-emerald-200 bg-emerald-50 text-emerald-700" : isSampleRecord(g.id) ? "border-amber-200 bg-amber-50 text-amber-700" : "border-stone-200 bg-stone-50 text-stone-600"}`}>
                      {/* A seeded guide without a registered fare waits for an admin to complete and activate it */}
                      {g.isActive ? "Active" : isSampleRecord(g.id) ? "Needs Review" : "Inactive"}
                    </span>
                  </TableCell>
                  <TableCell className="text-right"><TravelGuideRowActions id={g.id} spotName={g.spot.name} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-stone-500">
          <p>Page {page} of {totalPages}</p>
          <div className="flex gap-2">
            {page > 1 && <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={buildUrl({ page: String(page - 1) })}>Previous</Link></Button>}
            {page < totalPages && <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={buildUrl({ page: String(page + 1) })}>Next</Link></Button>}
          </div>
        </div>
      )}
    </div>
  )
}
