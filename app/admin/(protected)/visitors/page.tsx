import type { Metadata } from "next"
import Link from "next/link"
import { Users, Download } from "lucide-react"
import { getVisitorLogs } from "@/lib/services/visitor-logs.service"
import { getDemographicSummary } from "@/lib/services/reports.service"
import { getSpotOptions } from "@/lib/services/tourist-spots.service"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { SpotFilterSelect } from "@/components/shared/spot-filter-select"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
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
  searchParams: Promise<{ search?: string; source?: string; spot?: string; page?: string }>
}

const SOURCE_COLORS: Record<string, string> = {
  QR: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MANUAL: "bg-sky-50 text-sky-700 border-sky-200",
}

export default async function AdminVisitorsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const spotId = params.spot && params.spot !== "ALL" ? params.spot : undefined

  const [{ logs, total, totalPages }, demographics, spots] = await Promise.all([
    getVisitorLogs({
      spotId,
      search: params.search,
      source: params.source && params.source !== "ALL" ? params.source : undefined,
      page,
      pageSize: 25,
    }),
    getDemographicSummary(undefined, undefined, spotId),
    getSpotOptions(),
  ])

  const filteredSpotName = spotId ? spots.find((s) => s.id === spotId)?.name : undefined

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
          filteredSpotName
            ? `${total} visitor log${total !== 1 ? "s" : ""} for ${filteredSpotName}`
            : `${total} total visitor log${total !== 1 ? "s" : ""} across all spots`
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
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4 sm:mb-6">
        {[
          { label: "Total Groups", value: formatNumber(total) },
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

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <form className="flex-1 max-w-sm" action="/admin/visitors" method="GET">
          {params.source && <input type="hidden" name="source" value={params.source} />}
          {params.spot && <input type="hidden" name="spot" value={params.spot} />}
          <Input name="search" placeholder="Search by name or residence…" defaultValue={params.search ?? ""} />
        </form>
        <SpotFilterSelect
          spots={spots}
          value={spotId ?? "ALL"}
          basePath="/admin/visitors"
          params={params}
        />
        <div className="flex gap-2">
          {[{ label: "All", value: "" }, { label: "QR", value: "QR" }, { label: "Manual", value: "MANUAL" }].map(({ label, value }: { label: string; value: string }) => (
            <Link
              key={label}
              href={buildUrl({ source: value || undefined, page: "1" })}
              className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors ${
                (params.source ?? "") === value
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
              }`}
            >
              {label}
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {logs.length === 0 ? (
          <EmptyState icon={Users} title="No visitor logs" description="Visitor check-ins will appear here." className="py-12" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Leader / Group</TableHead>
                <TableHead className="hidden md:table-cell">Spot</TableHead>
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
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">{log.spot.name}</TableCell>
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
