import type { Metadata } from "next"
import { PageHeader } from "@/components/shared/page-header"
import { ReportGenerator } from "./report-generator"
import { prisma } from "@/lib/db/prisma"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  getDemographicSummary, getDestinationPerformance, getPeakDayData, getPeakHourData, getVisitorTrend,
} from "@/lib/services/reports.service"
import { PeakVisitorAnalytics, type PeakParams } from "@/components/features/analytics/peak-visitor-analytics"
import { Panel } from "@/components/features/dashboard/dashboard-blocks"
import { VisitorTrendChart } from "@/components/features/analytics/visitor-trend-chart"
import { DestinationBarChart } from "@/components/features/analytics/destination-bar-chart"
import { DemographicSummaryCard } from "@/components/features/analytics/demographic-summary-card"
import { PeakHourChart } from "@/components/features/analytics/peak-hour-chart"
import { PeakDayChart } from "@/components/features/analytics/peak-day-chart"

export const metadata: Metadata = {
  title: "Reports",
  description: "Generate and export tourism performance reports.",
}

/**
 * Reports: the report generator, then Detailed Analytics — the analysis moved off the Admin
 * Dashboard (#245) so the dashboard stays a quick overview: monthly visitor trends, top destinations,
 * gender and origin, peak hours and days, and the full Peak Visitor Analytics with its charts.
 */
export default async function ReportsPage({ searchParams }: { searchParams: Promise<PeakParams> }) {
  await requireAdmin()
  const params = await searchParams
  const [spots, trend, destinations, demographics, peakHours, peakDays] = await Promise.all([
    prisma.touristSpot.findMany({ where: { status: "PUBLISHED" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    getVisitorTrend(12),
    getDestinationPerformance(8),
    getDemographicSummary(),
    getPeakHourData(),
    getPeakDayData(),
  ])

  return (
    <div>
      <PageHeader title="Reports" description="Generate monthly, quarterly, or custom tourism performance reports." />
      <ReportGenerator />

      <section id="detailed-analytics" aria-label="Detailed Analytics" className="mt-8 scroll-mt-24 space-y-4">
        <div>
          <h2 className="text-lg font-bold text-stone-900">Detailed Analytics</h2>
          <p className="text-sm text-stone-500">From the visitor records. The Dashboard shows only the summary.</p>
        </div>
        <Panel title="Monthly Visitor Trends (12 Months)"><VisitorTrendChart data={trend} /></Panel>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title="Top Destinations by Visits">
            <DestinationBarChart data={destinations.map((d: { name: string; visitCount: number; categoryColor: string }) => ({ name: d.name, visitCount: d.visitCount, categoryColor: d.categoryColor }))} />
          </Panel>
          <Panel title="Visitor Demographics" subtitle="Gender, origin and top origins">
            <DemographicSummaryCard
              totalHeadcount={demographics.totalHeadcount}
              maleCount={demographics.maleCount}
              femaleCount={demographics.femaleCount}
              localHeadcount={demographics.localHeadcount}
              domesticHeadcount={demographics.domesticHeadcount}
              foreignHeadcount={demographics.foreignHeadcount}
              topResidences={demographics.topResidences}
            />
          </Panel>
        </div>
        <PeakVisitorAnalytics params={params} spots={spots} all />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel title="Peak Visiting Hours" subtitle="Visitor groups by hour of day (6AM–9PM)"><PeakHourChart data={peakHours} /></Panel>
          <Panel title="Visits by Day of Week" subtitle="Weekend vs weekday"><PeakDayChart data={peakDays} /></Panel>
        </div>
      </section>
    </div>
  )
}
