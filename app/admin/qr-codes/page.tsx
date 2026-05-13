import type { Metadata } from "next"
import Link from "next/link"
import { QrCode, Download } from "lucide-react"
import { getSpots } from "@/lib/services/tourist-spots.service"
import { getCategories } from "@/lib/services/categories.service"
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
import { SpotStatusBadge } from "@/components/features/admin/destinations/spot-status-badge"
import { AdminQRFilter } from "./admin-qr-filter"
import type { SpotStatus } from "@/types/spot"

export const metadata: Metadata = {
  title: "QR Code Management",
  description: "Generate and download QR codes for all tourist destinations.",
}

interface PageProps {
  searchParams: Promise<{ search?: string; categoryId?: string; status?: string; page?: string }>
}

export default async function AdminQRCodesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const [{ spots, total }, categories] = await Promise.all([
    getSpots({
      search: params.search,
      categoryId: params.categoryId,
      status: (params.status as SpotStatus | "ALL") ?? "ALL",
      page,
      pageSize: 20,
    }),
    getCategories(true),
  ])

  return (
    <div>
      <PageHeader
        title="QR Code Management"
        description={`${total} tourist spot${total !== 1 ? "s" : ""}`}
      />

      <AdminQRFilter categories={categories} />

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
        {spots.length === 0 ? (
          <EmptyState
            icon={QrCode}
            title="No spots found"
            description="Adjust your filters or add tourist spots."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Spot Name</TableHead>
                <TableHead className="hidden md:table-cell">Category</TableHead>
                <TableHead className="hidden lg:table-cell">Status</TableHead>
                <TableHead className="text-center">QR Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {spots.map((spot) => (
                <TableRow key={spot.id} className="hover:bg-stone-50">
                  <TableCell>
                    <div>
                      <p className="text-sm font-medium text-stone-900">{spot.name}</p>
                      <p className="text-xs text-stone-400">
                        {spot.barangay ? `${spot.barangay}, ` : ""}Naawan
                      </p>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {spot.category ? (
                      <Badge
                        variant="outline"
                        className="text-xs rounded-full"
                        style={{
                          backgroundColor: spot.category.color + "18",
                          color: spot.category.color,
                          borderColor: spot.category.color + "40",
                        }}
                      >
                        {spot.category.name}
                      </Badge>
                    ) : (
                      <span className="text-xs text-stone-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <SpotStatusBadge status={spot.status as SpotStatus} />
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-center gap-2">
                      <a
                        href={`/api/qr/download?spotId=${spot.id}&type=visitor-log`}
                        download
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 hover:border-emerald-400 transition-colors"
                      >
                        <Download className="h-3.5 w-3.5 text-emerald-600" />
                        Visitor Log
                      </a>
                      <a
                        href={`/api/qr/download?spotId=${spot.id}&type=feedback`}
                        download
                        className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 hover:border-sky-400 transition-colors"
                      >
                        <Download className="h-3.5 w-3.5 text-sky-600" />
                        Feedback
                      </a>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {total > 20 && (
        <div className="flex items-center justify-between mt-4 text-sm text-stone-500">
          <p>Page {page}</p>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href={`?${new URLSearchParams({ ...params, page: String(page - 1) })}`}>
                  Previous
                </Link>
              </Button>
            )}
            {spots.length === 20 && (
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href={`?${new URLSearchParams({ ...params, page: String(page + 1) })}`}>
                  Next
                </Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
