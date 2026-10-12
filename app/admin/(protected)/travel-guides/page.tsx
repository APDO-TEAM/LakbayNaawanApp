import type { Metadata } from "next"
import Link from "next/link"
import { Plus, Route, Pencil } from "lucide-react"
import { getTravelGuides } from "@/lib/services/travel-guides.service"
import { PageHeader } from "@/components/shared/page-header"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"

type TravelGuideItem = Awaited<ReturnType<typeof getTravelGuides>>[number]

export const metadata: Metadata = {
  title: "Travel Guides",
  description: "Manage travel guides from major cities to Naawan.",
}

export default async function AdminTravelGuidesPage() {
  const guides = await getTravelGuides(true)

  return (
    <div>
      <PageHeader
        title="Travel Guides"
        description="Step-by-step directions from major cities to the Naawan Bus Terminal."
      >
        <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          <Link href="/admin/travel-guides/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Travel Option
          </Link>
        </Button>
      </PageHeader>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {guides.length === 0 ? (
          <EmptyState
            icon={Route}
            title="No travel guides yet"
            description="Add a guide for travelers coming from major cities like Manila, Cebu, or Davao."
            className="py-12"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead className="text-stone-600">Origin City</TableHead>
                <TableHead className="text-stone-600">Travel Option</TableHead>
                <TableHead className="text-stone-600 hidden md:table-cell">Steps</TableHead>
                <TableHead className="text-stone-600 hidden lg:table-cell">Status</TableHead>
                <TableHead className="text-stone-600 w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {guides.map((guide: TravelGuideItem) => (
                <TableRow key={guide.id} className="hover:bg-stone-50">
                  <TableCell className="text-sm font-medium text-stone-900">{guide.originCity}</TableCell>
                  <TableCell className="text-sm text-stone-600">{guide.label}</TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">
                    {guide.steps.length} step{guide.steps.length !== 1 ? "s" : ""}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    <Badge
                      variant="outline"
                      className={`text-xs rounded-full ${guide.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-stone-50 text-stone-500"}`}
                    >
                      {guide.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-8 w-8" asChild>
                      <Link href={`/admin/travel-guides/${guide.id}/edit`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </div>
  )
}
