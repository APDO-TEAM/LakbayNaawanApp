import { PeakVisitorAnalytics, type PeakParams } from "@/components/features/analytics/peak-visitor-analytics"
import { prisma } from "@/lib/db/prisma"
import { getTourismFeedback } from "@/lib/services/tourism-feedback.service"
import type { Metadata } from "next"
import Link from "next/link"
import { Download } from "lucide-react"
import { requireAdmin } from "@/lib/auth/require-admin"
import {
  getAdminDashboardMetrics,
  getVisitorTrend,
  getDestinationPerformance,
  getFeedbackSummary,
  getDemographicSummary,
  getItinerarySummary,
  getPeakHourData,
  getPeakDayData,
  getMonthlyActivity,
} from "@/lib/services/reports.service"
import { getVisitorLogs, establishmentName } from "@/lib/services/visitor-logs.service"
import { MetricCard, trendFrom } from "@/components/features/analytics/metric-card"
import { VisitorTrendChart } from "@/components/features/analytics/visitor-trend-chart"
import { DestinationBarChart } from "@/components/features/analytics/destination-bar-chart"
import { SentimentPieChart } from "@/components/features/analytics/sentiment-pie-chart"
import { DemographicSummaryCard } from "@/components/features/analytics/demographic-summary-card"
import { QRSourceCard } from "@/components/features/analytics/qr-source-card"
import { PeakHourChart } from "@/components/features/analytics/peak-hour-chart"
import { PeakDayChart } from "@/components/features/analytics/peak-day-chart"
import { DashboardGreeting, Panel, SourceTag, ActivityRow } from "@/components/features/dashboard/dashboard-blocks"
import { formatNumber, formatDate } from "@/lib/utils/format"

type VisitorLog = Awaited<ReturnType<typeof getVisitorLogs>>["logs"][number]

export const metadata: Metadata = {
  title: "Admin Dashboard",
}

export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<PeakParams> }) {
  const session = await requireAdmin()
  const peakParams = await searchParams
  // Published tourist spots for the Peak Visitor Analytics filter (#167)
  const peakSpots = await prisma.touristSpot.findMany({ where: { status: "PUBLISHED" }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  const [metrics, trend, destinations, feedbackSummary, demographics, itinerarySummary,
    { logs: recentLogs }, { feedback: recentFeedback }, peakHours, peakDays, monthly] = await Promise.all([
    getAdminDashboardMetrics(),
    getVisitorTrend(6),
    getDestinationPerformance(8),
    getFeedbackSummary(),
    getDemographicSummary(),
    getItinerarySummary(),
    getVisitorLogs({ page: 1, pageSize: 5 }),
    getTourismFeedback({ page: 1, pageSize: 5 }).then((r) => ({ feedback: r.items })),
    getPeakHourData(),
    getPeakDayData(),
    getMonthlyActivity(6),
  ])
  // Sparklines/trend chips only where there's real monthly data
  const visitorSeries = trend.map((t) => t.visitors)
  const headcountSeries = trend.map((t) => t.headcount)

  const src = (s: string) => demographics.bySource.find((x: { source: string; count: number; headcount: number }) => x.source === s)

  // Minimal, uniform layout with the same blocks as the Manager Dashboard (Revision Report v4 §8)
  return (
    <div className="space-y-4">
      {/* No Add Spot here; tourist spots are added from Tourist Spots (#169) */}
      <DashboardGreeting role="Admin" name={session.user.name} description="Here's an overview of Naawan's tourism performance." />

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <MetricCard title="Visitor Groups" value={formatNumber(metrics.totalVisitorLogs)} subtitle={`${formatNumber(metrics.monthlyVisitorLogs)} this month`} trend={trendFrom(visitorSeries)} spark={visitorSeries} />
        <MetricCard title="Total Headcount" value={formatNumber(metrics.totalHeadcount)} subtitle={`${formatNumber(metrics.monthlyHeadcount)} this month`} trend={trendFrom(headcountSeries)} spark={headcountSeries} />
        <MetricCard title="Active Spots" value={metrics.activeSpots} subtitle="Published destinations" />
        <MetricCard title="Average Rating" value={metrics.avgRating > 0 ? metrics.avgRating.toFixed(1) : "—"} subtitle={`${formatNumber(metrics.totalFeedback)} total reviews`} />
        <MetricCard title="Total Feedback" value={formatNumber(metrics.totalFeedback)} subtitle={`${metrics.negativeFeedback} negative`} trend={(() => { const t = trendFrom(monthly.negative); return t && { ...t, positive: !t.positive } })()} spark={monthly.feedback} />
        <MetricCard title="Generated Itineraries" value={formatNumber(metrics.totalItineraries)} subtitle={`${itinerarySummary.overBudget} over budget`} trend={trendFrom(monthly.itineraries)} spark={monthly.itineraries} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Visitor Trend (6 Months)" className="lg:col-span-2"
          action={<a href="/api/reports/export?type=visitors&format=csv" className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"><Download className="h-3 w-3" />Export</a>}>
          <VisitorTrendChart data={trend} />
        </Panel>
        <Panel title="Feedback Sentiment">
          <SentimentPieChart positive={feedbackSummary.positive} neutral={feedbackSummary.neutral} negative={feedbackSummary.negative} />
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Visitor Source — QR vs Manual" subtitle="Digital QR scans vs manually entered visitor logs">
          <QRSourceCard qrCount={src("QR")?.count ?? 0} manualCount={src("MANUAL")?.count ?? 0} qrHeadcount={src("QR")?.headcount ?? 0} manualHeadcount={src("MANUAL")?.headcount ?? 0} />
        </Panel>
        <Panel title="Top Destinations by Visits" subtitle={metrics.mostVisitedSpot ? `Most visited: ${metrics.mostVisitedSpot.name}` : undefined}>
          <DestinationBarChart data={destinations.map((d: { name: string; visitCount: number; categoryColor: string }) => ({ name: d.name, visitCount: d.visitCount, categoryColor: d.categoryColor }))} />
        </Panel>
      </div>

      <Panel title="Visitor Demographics">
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

      {/* When tourist spots receive the most visitors (#167) */}
      <PeakVisitorAnalytics params={peakParams} spots={peakSpots} all />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title="Peak Visiting Hours" subtitle="Visitor groups by hour of day (6AM–9PM)"><PeakHourChart data={peakHours} /></Panel>
        <Panel title="Visits by Day of Week" subtitle="Weekend vs weekday"><PeakDayChart data={peakDays} /></Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel title="Recent Visitors" action={<Link href="/admin/visitors" className="text-xs font-semibold text-emerald-700 hover:underline">View all</Link>}>
          {recentLogs.length === 0 ? <p className="py-6 text-center text-sm text-stone-400">No visitor logs yet</p> : (
            <ul className="divide-y divide-stone-100">
              {recentLogs.map((log: VisitorLog) => (
                <ActivityRow key={log.id} initial={log.visitorName ?? "?"}
                  title={`${log.visitorName ?? "Anonymous"} · ${log.groupSize} person${log.groupSize !== 1 ? "s" : ""}`}
                  meta={establishmentName(log)}
                  right={<><SourceTag source={log.source} /><span className="text-[10px] text-stone-400">{formatDate(log.visitedAt)}</span></>} />
              ))}
            </ul>
          )}
        </Panel>
        {/* Naawan Tourism Feedback only; establishment reviews are their managers' (#165) */}
        <Panel title="Naawan Tourism Feedback" action={<Link href="/admin/tourism-feedback" className="text-xs font-semibold text-emerald-700 hover:underline">View all</Link>}>
          {recentFeedback.length === 0 ? <p className="py-6 text-center text-sm text-stone-400">No feedback yet</p> : (
            <ul className="divide-y divide-stone-100">
              {recentFeedback.map((fb) => (
                <li key={fb.id} className="py-2.5">
                  <Link href={`/admin/tourism-feedback?highlight=${fb.id}#tf-${fb.id}`} className="block hover:text-emerald-800">
                    <p className={`line-clamp-2 text-sm ${fb.isRead ? "text-stone-600" : "font-semibold text-stone-900"}`}>{fb.message}</p>
                    <p className="mt-0.5 text-[10px] text-stone-400">{formatDate(fb.createdAt)}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Quick Actions">
          <div className="grid grid-cols-2 gap-2">
            {[
              { href: "/admin/reports", label: "Generate Report" },
              { href: "/api/reports/export?type=visitors", label: "Export Visitors" },
              { href: "/api/reports/export?type=feedback", label: "Export Feedback" },
              { href: "/admin/audit-logs", label: "View Audit Logs" },
            ].map(({ href, label }) => (
              <a key={href} href={href} className="rounded-lg border border-stone-200 bg-stone-50/60 px-3 py-2.5 text-center text-xs font-semibold text-stone-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800">{label}</a>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  )
}
