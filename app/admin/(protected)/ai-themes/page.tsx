import type { Metadata } from "next"
import Link from "next/link"
import { Info, ArrowUpRight } from "lucide-react"
import { getThemeOverview, getSpotsForThemeAssignment } from "@/lib/services/itinerary-themes.service"
import { PageHeader } from "@/components/shared/page-header"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { EditThemeModal } from "@/components/features/admin/ai-themes/edit-theme-modal"
import type { ItineraryTheme } from "@prisma/client"

export const metadata: Metadata = {
  title: "Itinerary Themes",
  description: "Manage the 4 itinerary themes and the destinations assigned to each. Ready-Made Itineraries use only these destinations.",
}

export default async function AiThemesPage() {
  const [themes, assignableSpots] = await Promise.all([
    getThemeOverview(),
    getSpotsForThemeAssignment(),
  ])

  return (
    <div>
      <PageHeader
        title="Itinerary Themes"
        description="Manage the 4 itinerary themes and the destinations assigned to each. Ready-Made Itineraries use only these destinations."
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {themes.map((theme) => (
          <div key={theme.value} className="rounded-2xl border border-stone-200 bg-white p-5">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-xl mb-3"
              style={{ backgroundColor: `${theme.color}1a` }}
            >
              <div className="h-3 w-3 rounded-full" style={{ backgroundColor: theme.color }} />
            </div>
            <p className="font-bold text-stone-900 text-sm">{theme.label}</p>
            <p className="text-xs text-stone-500 mt-1 leading-relaxed">{theme.desc}</p>
            <div className="flex items-center gap-2 mt-3">
              <span className="text-xs font-semibold rounded-full px-2.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200">
                Active
              </span>
              <span className="text-xs text-stone-400">{theme.destinationCount} destination{theme.destinationCount !== 1 ? "s" : ""}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto mb-6">
        <div className="px-5 py-4 border-b border-stone-100">
          <h3 className="text-sm font-bold text-stone-900">Themes List</h3>
          <p className="text-xs text-stone-500 mt-0.5">These themes are available when tagging destinations.</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="bg-stone-50 hover:bg-stone-50">
              <TableHead>Theme Name</TableHead>
              <TableHead>Description</TableHead>
              <TableHead>Color</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Destinations</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {themes.map((theme) => (
              <TableRow key={theme.value} className="hover:bg-stone-50 align-top">
                <TableCell className="text-sm font-semibold text-stone-900 whitespace-nowrap">{theme.label}</TableCell>
                <TableCell className="text-xs text-stone-500 min-w-56 max-w-xs whitespace-normal">{theme.desc}</TableCell>
                <TableCell>
                  <div className="h-4 w-4 rounded-full border border-stone-200" style={{ backgroundColor: theme.color }} />
                </TableCell>
                <TableCell>
                  <span className="text-xs font-semibold rounded-full px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Active
                  </span>
                </TableCell>
                <TableCell>
                  {theme.destinationCount === 0 ? (
                    <span className="text-xs text-stone-400">None tagged yet</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5 min-w-64 max-w-md">
                      {theme.destinations.map((d) => (
                        <Link
                          key={d.id}
                          href={`/admin/destinations/${d.id}/edit`}
                          className="inline-flex items-center gap-1 text-[11px] font-medium rounded-full px-2 py-0.5 bg-stone-100 text-stone-600 hover:bg-stone-200 transition-colors"
                        >
                          {d.name}
                          {/* Only published destinations are used in Ready-Made Itineraries (#213) */}
                          {d.status !== "PUBLISHED" && <span className="text-stone-400">· {d.status === "DRAFT" ? "Draft, not used" : "Archived, not used"}</span>}
                          <ArrowUpRight className="h-2.5 w-2.5" />
                        </Link>
                      ))}
                    </div>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <EditThemeModal
                    themeValue={theme.value as ItineraryTheme}
                    themeLabel={theme.label}
                    spots={assignableSpots}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-start gap-3 rounded-2xl border border-sky-200 bg-sky-50 p-4">
        <Info className="h-4 w-4 text-sky-600 shrink-0 mt-0.5" />
        <div className="text-xs text-sky-700 space-y-1">
          <p className="font-bold uppercase tracking-wide text-sky-800">How It Works</p>
          <p>When adding or editing a tourist spot, you can assign one or more itinerary themes.</p>
          <p>A destination can belong to more than one theme.</p>
          <p>A Ready-Made Itinerary for a theme uses only the published destinations assigned to it — no other destinations are added.</p>
        </div>
      </div>
    </div>
  )
}
