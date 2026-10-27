import type { Metadata } from "next"
import Link from "next/link"
import { FileText, Eye } from "lucide-react"
import { getApplications } from "@/lib/services/establishment-applications.service"
import {
  APPLICATION_STATUSES,
  APPLICATION_ESTABLISHMENT_TYPE_LABELS,
} from "@/lib/validations/establishment-application.schema"
import { PageHeader } from "@/components/shared/page-header"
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
import { EmptyState } from "@/components/shared/empty-state"
import { formatDate } from "@/lib/utils/format"
import type { ApplicationStatus, ApplicationEstablishmentType } from "@prisma/client"
import { RemovedRecordNotice } from "@/components/shared/removed-record-notice"

type ApplicationItem = Awaited<ReturnType<typeof getApplications>>["applications"][number]

export const metadata: Metadata = {
  title: "Establishment Applications",
  description: "Review and approve establishment registration applications.",
}

const STATUS_COLORS: Record<ApplicationStatus, string> = {
  PENDING: "bg-amber-50 text-amber-700 border-amber-200",
  UNDER_REVIEW: "bg-sky-50 text-sky-700 border-sky-200",
  APPROVED: "bg-emerald-50 text-emerald-700 border-emerald-200",
  REJECTED: "bg-red-50 text-red-700 border-red-200",
}

interface ApplicationsPageProps {
  searchParams: Promise<{ status?: string; search?: string; page?: string; removed?: string }>
}

export default async function AdminApplicationsPage({ searchParams }: ApplicationsPageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")
  const status = (params.status as ApplicationStatus | "ALL") ?? "ALL"

  const { applications, total, totalPages } = await getApplications({
    status,
    search: params.search,
    page,
    pageSize: 20,
  })

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/admin/applications?${p.toString()}`
  }

  return (
    <div>
      {params.removed && <RemovedRecordNotice what="application" />}
      <PageHeader
        title="Establishment Applications"
        description={`${total} application${total !== 1 ? "s" : ""} — review business permits and approve or reject new listings`}
      />

      <div className="flex flex-wrap gap-2 mb-6">
        <Link
          href={buildUrl({ status: undefined, page: "1" })}
          className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors ${
            status === "ALL" ? "bg-stone-900 text-white border-stone-900" : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
          }`}
        >
          All
        </Link>
        {APPLICATION_STATUSES.map((s) => (
          <Link
            key={s}
            href={buildUrl({ status: s, page: "1" })}
            className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors ${
              status === s ? "bg-stone-900 text-white border-stone-900" : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
            }`}
          >
            {s.charAt(0) + s.slice(1).toLowerCase().replace("_", " ")}
          </Link>
        ))}
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {applications.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No applications found"
            description="New establishment registration applications will appear here."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600">Establishment</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Type</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Applicant</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Date</TableHead>
                <TableHead className="text-stone-600">Status</TableHead>
                <TableHead className="text-stone-600 text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {applications.map((app: ApplicationItem) => (
                <TableRow key={app.id} className="hover:bg-stone-50">
                  <TableCell className="text-sm font-medium text-stone-900">
                    <span className="flex items-center gap-2">
                      {app.name}
                      {!app.seenByAdminAt && (
                        <Badge className="rounded-full bg-red-500 text-white text-[10px] px-2 py-0 hover:bg-red-500">New</Badge>
                      )}
                    </span>
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">
                    {APPLICATION_ESTABLISHMENT_TYPE_LABELS[app.establishmentType]}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-600">
                    <p>{app.applicantName}</p>
                    <p className="text-xs text-stone-400">{app.applicantEmail}</p>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-500">{formatDate(app.createdAt)}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={`text-xs rounded-full ${STATUS_COLORS[app.status]}`}>
                      {app.status === "PENDING" ? "Pending Review" : app.status.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {/* Pending: an obvious primary action; decided: a quiet View (Revision Report v3 §7.2) */}
                    {app.status === "PENDING" || app.status === "UNDER_REVIEW" ? (
                      <Button size="sm" className="h-8 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700" asChild>
                        <Link href={`/admin/applications/${app.id}`}>Review Application</Link>
                      </Button>
                    ) : (
                      <Button variant="ghost" size="sm" className="h-8 rounded-lg px-2 text-xs text-stone-600" asChild>
                        <Link href={`/admin/applications/${app.id}`}><Eye className="mr-1 h-3.5 w-3.5" />View</Link>
                      </Button>
                    )}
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
