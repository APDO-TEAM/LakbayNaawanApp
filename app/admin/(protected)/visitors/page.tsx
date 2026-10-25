import type { Metadata } from "next"
import Link from "next/link"
import { Users, Download } from "lucide-react"
import { getVisitorLogs, getVisitTypeCounts, getCheckInEstablishmentOptions, visitorLogWhere, establishmentName } from "@/lib/services/visitor-logs.service"
import { getDemographicSummary } from "@/lib/services/reports.service"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { VisitorRecordsToolbar, VisitTypeBadge } from "@/components/features/visitors/visitor-records-toolbar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { formatDate, formatNumber } from "@/lib/utils/format"

type VisitorLog = Awaited<ReturnType<typeof getVisitorLogs>>["logs"][number]

export const metadata: Metadata = {
  title: "Visitor Records",
  description: "View all visitor check-in records.",
}

interface PageProps {
  searchParams: Promise<{ search?: string; source?: string; establishment?: string; visitType?: string; spot?: string; page?: string }>
}

const SOURCE_COLORS: Record<string, string> = {
  QR: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MANUAL: "bg-sky-50 text-sky-700 border-sky-200",
}

export default async function AdminVisitorsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  // Old ?spot= links still filter by that tourist spot
  const establishment = params.establishment ?? (params.spot && params.spot !== "ALL" ? `spot:${params.spot}` : undefined)
  const filters = { establishment, visitType: params.visitType, search: params.search, source: params.source }
  const spotId = establishment?.startsWith("spot:") ? establishment.slice(5) : undefined

  const [{ logs, total, totalPages }, demographics, byType, establishments] = await Promise.all([
    getVisitorLogs({ ...filters, page, pageSize: 25 }),
    getDemographicSummary(undefined, undefined, visitorLogWhere(filters)),
    getVisitTypeCounts(visitorLogWhere(filters)),
    getCheckInEstablishmentOptions(),
  ])

  const filteredName = establishment ? establishments.find((e) => e.value === establishment)?.label : undefined

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/admin/visitors?${p.toString()}`
  }

  return (
    <div>
      <PageHeader
        title="Visitor Records"
        description={
          filteredName
            ? `${total} visitor log${total !== 1 ? "s" : ""} for ${filteredName}`
            : `${total} total visitor log${total !== 1 ? "s" : ""} across all establishments`
        }
      >
        <Button asChild variant="outline" size="sm" className="rounded-xl">
          <a
            href={`/api/reports/export?type=visitors&format=excel${spotId ? `&spotId=${spotId}` : ""}`}
            download
          >
            <Download className="mr-2 h-4 w-4 text-emerald-600" />
            Export Excel
          </a>
        </Button>
      </PageHeader>

      {/* Analytics summary */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-4 sm:mb-6">
        {[
          { label: "Total Groups", value: formatNumber(total) },
          { label: "Tourist Spot Visitors", value: formatNumber(byType.TOURIST_SPOT) },
          { label: "Accommodation Visitors", value: formatNumber(byType.ACCOMMODATION) },
          { label: "Both Services", value: formatNumber(byType.BOTH) },
          { label: "Headcount", value: formatNumber(demographics.totalHeadcount) },
          { label: "Male", value: formatNumber(demographics.maleCount) },
          { label: "Female", value: formatNumber(demographics.femaleCount) },
          { label: "Local", value: formatNumber(demographics.localHeadcount) },
          { label: "Foreign", value: formatNumber(demographics.foreignHeadcount) },
        ].map(({ label, value }: { label: string; value: string }) => (
          <div key={label} className="bg-white rounded-2xl border border-stone-200 p-4 text-center">
            <p className="text-xl font-bold text-stone-900">{value}</p>
            <p className="text-xs text-stone-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      <VisitorRecordsToolbar basePath="/admin/visitors" params={{ ...params, establishment }} establishments={establishments} />

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {logs.length === 0 ? (
          <EmptyState icon={Users} title="No visitor logs" description="Visitor check-ins will appear here." className="py-12" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Leader / Group</TableHead>
                <TableHead className="hidden md:table-cell">Establishment</TableHead>
                <TableHead>Visit Type</TableHead>
                <TableHead className="hidden md:table-cell">Residence</TableHead>
                <TableHead>Source</TableHead>
                <TableHead className="hidden lg:table-cell">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log: VisitorLog) => (
                <TableRow key={log.id} className="hover:bg-stone-50">
                  <TableCell>
                    <p className="text-sm font-medium text-stone-900">{log.visitorName ?? "—"}</p>
                    <p className="text-xs text-stone-400">{log.groupSize} · {log.maleCount}M/{log.femaleCount}F</p>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">{establishmentName(log)}</TableCell>
                  <TableCell><VisitTypeBadge type={log.visitType} /></TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">
                    {[log.residence, log.province].filter(Boolean).join(", ") || "—"}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`text-xs rounded-full ${SOURCE_COLORS[log.source] ?? ""}`}>
                      {log.source}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-500">{formatDate(log.visitedAt)}</TableCell>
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
