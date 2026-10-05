import type { Metadata } from "next"
import Link from "next/link"
import { Users, Store } from "lucide-react"
import { getManagerSpot } from "@/lib/auth/ownership"
import { getVisitorLogs } from "@/lib/services/visitor-logs.service"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { ManualVisitorLogDialog } from "@/components/features/manager/visitors/manual-visitor-log-dialog"
import { EditVisitorLogDialog } from "@/components/features/manager/visitors/edit-visitor-log-dialog"
import { formatDate } from "@/lib/utils/format"

type VisitorLog = Awaited<ReturnType<typeof getVisitorLogs>>["logs"][number]

export const metadata: Metadata = {
  title: "Visitor Records",
  description: "View visitor logs for your assigned tourist spot.",
}

interface PageProps {
  searchParams: Promise<{ search?: string; source?: string; page?: string; spotId?: string }>
}

const SOURCE_COLORS: Record<string, string> = {
  QR: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MANUAL: "bg-sky-50 text-sky-700 border-sky-200",
}

export default async function ManagerVisitorsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")
  const spot = await getManagerSpot(params.spotId)

  if (!spot) {
    return (
      <div>
        <PageHeader title="Visitor Records" />
        <EmptyState
          icon={Store}
          title="No spot assigned"
          description="You need an assigned tourist spot to view visitor records."
        />
      </div>
    )
  }

  const { logs, total, totalPages } = await getVisitorLogs({
    spotId: spot.id,
    search: params.search,
    source: params.source && params.source !== "ALL" ? params.source : undefined,
    page,
    pageSize: 20,
  })

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    const merged = { ...params, ...overrides }
    Object.entries(merged).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/manager/visitors?${p.toString()}`
  }

  return (
    <div>
      <PageHeader
        title="Visitor Records"
        description={`${total} log${total !== 1 ? "s" : ""} for ${spot.name}`}
      >
        <ManualVisitorLogDialog spotId={spot.id} />
      </PageHeader>

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <form className="flex-1 max-w-sm" action="/manager/visitors" method="GET">
          {params.source && <input type="hidden" name="source" value={params.source} />}
          <Input
            name="search"
            placeholder="Search by name or residence…"
            defaultValue={params.search ?? ""}
          />
        </form>
        <div className="flex gap-2">
          {[
            { label: "All", value: "" },
            { label: "QR", value: "QR" },
            { label: "Manual", value: "MANUAL" },
          ].map(({ label, value }: { label: string; value: string }) => (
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
          <EmptyState
            icon={Users}
            title="No visitor logs yet"
            description="Visitor check-ins will appear here. Use Manual Log for walk-in visitors."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Group Leader</TableHead>
                <TableHead className="hidden sm:table-cell">Size</TableHead>
                <TableHead className="hidden md:table-cell">Residence</TableHead>
                <TableHead className="hidden lg:table-cell">Purpose</TableHead>
                <TableHead>Source</TableHead>
                <TableHead className="hidden xl:table-cell">Date</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log: VisitorLog) => (
                <TableRow key={log.id} className="hover:bg-stone-50">
                  <TableCell>
                    <p className="text-sm font-medium text-stone-900">
                      {log.visitorName ?? "—"}
                    </p>
                    <p className="text-xs text-stone-400">
                      {log.maleCount}M / {log.femaleCount}F
                    </p>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-sm font-semibold text-stone-900">
                    {log.groupSize}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">
                    {[log.residence, log.province].filter(Boolean).join(", ") || "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-500">
                    {log.visitPurpose ?? "—"}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-xs rounded-full ${SOURCE_COLORS[log.source] ?? ""}`}
                    >
                      {log.source}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-sm text-stone-500">
                    {formatDate(log.visitedAt)}
                  </TableCell>
                  <TableCell className="text-right">
                    <EditVisitorLogDialog
                      logId={log.id}
                      defaultValues={{
                        visitorName: log.visitorName ?? "",
                        groupSize: log.groupSize,
                        maleCount: log.maleCount,
                        femaleCount: log.femaleCount,
                        residence: log.residence ?? undefined,
                        province: log.province ?? undefined,
                        visitPurpose: log.visitPurpose ?? undefined,
                        notes: log.notes ?? undefined,
                      }}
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
                <Link href={buildUrl({ page: String(page - 1) })}>Previous</Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href={buildUrl({ page: String(page + 1) })}>Next</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
