import type { Metadata } from "next"
import Link from "next/link"
import { FileText } from "lucide-react"
import { prisma } from "@/lib/db/prisma"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { AuditLogFilters } from "./audit-log-filters"

type AuditLogWithUser = {
  id: string
  action: string
  entity: string
  entityId: string | null
  createdAt: Date
  user: { name: string | null; email: string | null } | null
}

export const metadata: Metadata = {
  title: "Audit Logs",
  description: "System audit trail for admin actions.",
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  UPDATE: "bg-sky-50 text-sky-700 border-sky-200",
  DELETE: "bg-red-50 text-red-700 border-red-200",
  ARCHIVE: "bg-amber-50 text-amber-700 border-amber-200",
  RESTORE: "bg-violet-50 text-violet-700 border-violet-200",
  ASSIGN: "bg-orange-50 text-orange-700 border-orange-200",
  PUBLISH: "bg-teal-50 text-teal-700 border-teal-200",
  LOGIN: "bg-stone-50 text-stone-600 border-stone-200",
}

interface PageProps {
  searchParams: Promise<{ action?: string; page?: string; userId?: string }>
}

export default async function AuditLogsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")
  const pageSize = 30

  const where = {
    AND: [
      params.action && params.action !== "ALL" ? { action: params.action as never } : {},
      params.userId ? { userId: params.userId } : {},
    ],
  }

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ])

  const totalPages = Math.ceil(total / pageSize)

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/admin/audit-logs?${p.toString()}`
  }

  return (
    <div>
      <PageHeader title="Audit Logs" description={`${total} system actions recorded`} />

      <AuditLogFilters currentAction={params.action ?? "ALL"} />

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto mt-4">
        {logs.length === 0 ? (
          <EmptyState icon={FileText} title="No audit logs" description="Admin actions will be recorded here." className="py-12" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Action</TableHead>
                <TableHead className="hidden sm:table-cell">Entity</TableHead>
                <TableHead className="hidden md:table-cell">User</TableHead>
                <TableHead className="hidden lg:table-cell">Entity ID</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((log: AuditLogWithUser) => (
                <TableRow key={log.id} className="hover:bg-stone-50">
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-xs rounded-full ${ACTION_COLORS[log.action] ?? "bg-stone-50 text-stone-600"}`}
                    >
                      {log.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-sm text-stone-700">
                    {log.entity}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">
                    {log.user?.name ?? log.user?.email ?? "System"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {log.entityId ? (
                      <span className="text-xs font-mono text-stone-400">{log.entityId.slice(0, 12)}…</span>
                    ) : (
                      <span className="text-xs text-stone-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-stone-500">
                    {new Date(log.createdAt).toLocaleString("en-PH", { dateStyle: "short", timeStyle: "short" })}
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
