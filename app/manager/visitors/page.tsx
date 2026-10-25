import type { Metadata } from "next"
import Link from "next/link"
import { Users, Store } from "lucide-react"
import { requireManager } from "@/lib/auth/require-manager"
import { getVisitorLogs, getManagerCheckInPlaces, getCheckInEstablishmentOptions, getVisitTypeCounts, visitorLogWhere, establishmentName } from "@/lib/services/visitor-logs.service"
import { VisitorRecordsToolbar, VisitTypeBadge } from "@/components/features/visitors/visitor-records-toolbar"
import { formatNumber } from "@/lib/utils/format"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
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
  description: "Visitor check-ins for your tourist spots and accommodations.",
}

interface PageProps {
  searchParams: Promise<{ search?: string; source?: string; page?: string; establishment?: string; visitType?: string; spotId?: string }>
}

const SOURCE_COLORS: Record<string, string> = {
  QR: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MANUAL: "bg-sky-50 text-sky-700 border-sky-200",
}

export default async function ManagerVisitorsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")
  const session = await requireManager()
  const managerId = session.user.role === "ADMIN" ? null : session.user.id
  const places = await getManagerCheckInPlaces(managerId)

  if (places.length === 0) {
    return (
      <div>
        <PageHeader title="Visitor Records" />
        <EmptyState
          icon={Store}
          title="No tourist spot or accommodation yet"
          description="Visitor Check-In is for tourist spots and accommodations. Dining places don't need it."
        />
      </div>
    )
  }

  const establishment = params.establishment ?? (params.spotId ? `spot:${params.spotId}` : undefined)
  const filters = { managerId: managerId ?? undefined, establishment, visitType: params.visitType, search: params.search, source: params.source }
  const [{ logs, total, totalPages }, byType, establishments] = await Promise.all([
    getVisitorLogs({ ...filters, page, pageSize: 20 }),
    getVisitTypeCounts(visitorLogWhere(filters)),
    getCheckInEstablishmentOptions(managerId ?? undefined),
  ])
  const scope = establishment ? establishments.find((e) => e.value === establishment)?.label : places.length === 1 ? places[0].name : "your establishments"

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
        description={`${total} log${total !== 1 ? "s" : ""} for ${scope}`}
      >
        <ManualVisitorLogDialog places={places.map(({ key, name, visitTypes }) => ({ key, name, visitTypes }))} />
      </PageHeader>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        {[
          { label: "Total Visitor Logs", value: total },
          { label: "Tourist Spot Visitors", value: byType.TOURIST_SPOT },
          { label: "Accommodation Visitors", value: byType.ACCOMMODATION },
          { label: "Both Services", value: byType.BOTH },
        ].map(({ label, value }) => (
          <div key={label} className="bg-white rounded-2xl border border-stone-200 p-4 text-center">
            <p className="text-xl font-bold text-stone-900">{formatNumber(value)}</p>
            <p className="text-xs text-stone-500 mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      <VisitorRecordsToolbar basePath="/manager/visitors" params={{ ...params, establishment }} establishments={establishments} />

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
                <TableHead className="hidden md:table-cell">Establishment</TableHead>
                <TableHead>Visit Type</TableHead>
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
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">{establishmentName(log)}</TableCell>
                  <TableCell><VisitTypeBadge type={log.visitType} /></TableCell>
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
