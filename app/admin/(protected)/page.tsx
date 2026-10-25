import type { Metadata } from "next"
import Link from "next/link"
import {
  MapPin,
  Users,
  Star,
  MessageSquare,
  QrCode,
  CalendarDays,
  ThumbsDown,
  Plus,
  FileBarChart,
  Download,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/shared/page-header"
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
import { getFeedback } from "@/lib/services/feedback.service"
import { MetricCard, trendFrom } from "@/components/features/analytics/metric-card"
import { VisitorTrendChart } from "@/components/features/analytics/visitor-trend-chart"
import { DestinationBarChart } from "@/components/features/analytics/destination-bar-chart"
import { SentimentPieChart } from "@/components/features/analytics/sentiment-pie-chart"
import { DemographicSummaryCard } from "@/components/features/analytics/demographic-summary-card"
import { QRSourceCard } from "@/components/features/analytics/qr-source-card"
import { PeakHourChart } from "@/components/features/analytics/peak-hour-chart"
import { PeakDayChart } from "@/components/features/analytics/peak-day-chart"
import { formatNumber, formatDate } from "@/lib/utils/format"
type FeedbackSentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE"

type VisitorLog = Awaited<ReturnType<typeof getVisitorLogs>>["logs"][number]
type FeedbackItem = Awaited<ReturnType<typeof getFeedback>>["feedback"][number]

export const metadata: Metadata = {
  title: "Admin Dashboard",
}

const SOURCE_COLORS: Record<string, string> = {
  QR: "bg-emerald-50 text-emerald-700 border-emerald-200",
  MANUAL: "bg-sky-50 text-sky-700 border-sky-200",
}

const SENTIMENT_COLORS: Record<FeedbackSentiment, string> = {
  POSITIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  NEUTRAL: "bg-amber-50 text-amber-700 border-amber-200",
  NEGATIVE: "bg-red-50 text-red-700 border-red-200",
}

export default async function AdminDashboardPage() {
  const [metrics, trend, destinations, feedbackSummary, demographics, itinerarySummary,
    { logs: recentLogs }, { feedback: recentFeedback }, peakHours, peakDays, monthly] = await Promise.all([
    getAdminDashboardMetrics(),
    getVisitorTrend(6),
    getDestinationPerformance(8),
    getFeedbackSummary(),
    getDemographicSummary(),
    getItinerarySummary(),
    getVisitorLogs({ page: 1, pageSize: 5 }),
    getFeedback({ page: 1, pageSize: 5 }),
    getPeakHourData(),
    getPeakDayData(),
    getMonthlyActivity(6),
  ])
  // Sparklines/trend chips only where there's real monthly data
  const visitorSeries = trend.map((t) => t.visitors)
  const headcountSeries = trend.map((t) => t.headcount)

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Tourism performance overview for Naawan"
      >
        <Button asChild className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" size="sm">
          <Link href="/admin/destinations/new">
            <Plus className="mr-2 h-4 w-4" />
            Add Spot
          </Link>
        </Button>
      </PageHeader>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <MetricCard
          title="Visitor Groups"
          value={formatNumber(metrics.totalVisitorLogs)}
          subtitle={`${formatNumber(metrics.monthlyVisitorLogs)} this month`}
          icon={Users}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
          trend={trendFrom(visitorSeries)}
          spark={visitorSeries}
          sparkColor="#10b981"
        />
        <MetricCard
          title="Total Headcount"
          value={formatNumber(metrics.totalHeadcount)}
          subtitle={`${formatNumber(metrics.monthlyHeadcount)} this month`}
          icon={Users}
          iconColor="text-sky-600"
          iconBg="bg-sky-50"
          trend={trendFrom(headcountSeries)}
          spark={headcountSeries}
          sparkColor="#0ea5e9"
        />
        <MetricCard
          title="Active Spots"
          value={metrics.activeSpots}
          subtitle="Published destinations"
          icon={MapPin}
          iconColor="text-violet-600"
          iconBg="bg-violet-50"
        />
        <MetricCard
          title="Avg Rating"
          value={metrics.avgRating > 0 ? metrics.avgRating.toFixed(1) : "—"}
          subtitle={`${formatNumber(metrics.totalFeedback)} total reviews`}
          icon={Star}
          iconColor="text-amber-600"
          iconBg="bg-amber-50"
        />
        <MetricCard
          title="Total Feedback"
          value={formatNumber(metrics.totalFeedback)}
          subtitle={`${metrics.negativeFeedback} negative`}
          icon={MessageSquare}
          iconColor="text-red-500"
          iconBg="bg-red-50"
          trend={trendFrom(monthly.feedback)}
          spark={monthly.feedback}
          sparkColor="#f87171"
        />
        <MetricCard
          title="Negative Feedback"
          value={metrics.negativeFeedback}
          subtitle="Needs attention"
          icon={ThumbsDown}
          iconColor="text-red-600"
          iconBg="bg-red-50"
          trend={(() => { const t = trendFrom(monthly.negative); return t && { ...t, positive: !t.positive } })()}
          spark={monthly.negative}
          sparkColor="#ef4444"
        />
        <MetricCard
          title="Itineraries"
          value={formatNumber(metrics.totalItineraries)}
          subtitle={`${itinerarySummary.overBudget} over budget`}
          icon={CalendarDays}
          iconColor="text-orange-600"
          iconBg="bg-orange-50"
          trend={trendFrom(monthly.itineraries)}
          spark={monthly.itineraries}
          sparkColor="#f97316"
        />
        <MetricCard
          title="Most Visited"
          value={metrics.mostVisitedSpot?.name ?? "—"}
          subtitle={metrics.mostVisitedSpot ? `${formatNumber(metrics.mostVisitedSpot.visitCount)} visits` : "No data yet"}
          icon={FileBarChart}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
        />
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Visitor trend */}
        <Card className="lg:col-span-2 rounded-2xl border-stone-200">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-stone-900">
                Visitor Trend (6 Months)
              </CardTitle>
              <Button asChild variant="ghost" size="sm" className="text-xs text-emerald-600">
                <a href="/api/reports/export?type=visitors&format=csv">
                  <Download className="mr-1 h-3 w-3" />
                  Export
                </a>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <VisitorTrendChart data={trend} />
          </CardContent>
        </Card>

        {/* Sentiment pie */}
        <Card className="rounded-2xl border-stone-200" role="region" aria-label="Feedback Sentiment">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-stone-900">
              Feedback Sentiment
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SentimentPieChart
              positive={feedbackSummary.positive}
              neutral={feedbackSummary.neutral}
              negative={feedbackSummary.negative}
            />
          </CardContent>
        </Card>
      </div>

      {/* QR vs Manual source */}
      <Card className="rounded-2xl border-stone-200" role="region" aria-label="Visitor Source — QR vs Manual">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold text-stone-900">
              Visitor Source — QR vs Manual
            </CardTitle>
            <QrCode className="h-4 w-4 text-stone-400" />
          </div>
          <p className="text-xs text-stone-400">Digital QR scans vs manually entered visitor logs</p>
        </CardHeader>
        <CardContent>
          <QRSourceCard
            qrCount={demographics.bySource.find((s: { source: string; count: number; headcount: number }) => s.source === "QR")?.count ?? 0}
            manualCount={demographics.bySource.find((s: { source: string; count: number; headcount: number }) => s.source === "MANUAL")?.count ?? 0}
            qrHeadcount={demographics.bySource.find((s: { source: string; count: number; headcount: number }) => s.source === "QR")?.headcount ?? 0}
            manualHeadcount={demographics.bySource.find((s: { source: string; count: number; headcount: number }) => s.source === "MANUAL")?.headcount ?? 0}
          />
        </CardContent>
      </Card>

      {/* Top destinations bar chart */}
      <Card className="rounded-2xl border-stone-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-stone-900">
            Top Destinations by Visits
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DestinationBarChart
            data={destinations.map((d: { name: string; visitCount: number; categoryColor: string }) => ({
              name: d.name,
              visitCount: d.visitCount,
              categoryColor: d.categoryColor,
            }))}
          />
        </CardContent>
      </Card>

      {/* Demographic analytics */}
      <div>
        <h2 className="text-base font-semibold text-stone-900 mb-4">Visitor Demographics</h2>
        <DemographicSummaryCard
          totalHeadcount={demographics.totalHeadcount}
          maleCount={demographics.maleCount}
          femaleCount={demographics.femaleCount}
          localHeadcount={demographics.localHeadcount}
          domesticHeadcount={demographics.domesticHeadcount}
          foreignHeadcount={demographics.foreignHeadcount}
          topResidences={demographics.topResidences}
        />
      </div>

      {/* Peak analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-stone-900">Peak Visiting Hours</CardTitle>
            <p className="text-xs text-stone-400">Visitor groups by hour of day (6AM–9PM)</p>
          </CardHeader>
          <CardContent>
            <PeakHourChart data={peakHours} />
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-stone-900">Visits by Day of Week</CardTitle>
            <p className="text-xs text-stone-400">Blue = weekend · Green = weekday</p>
          </CardHeader>
          <CardContent>
            <PeakDayChart data={peakDays} />
          </CardContent>
        </Card>
      </div>

      {/* Bottom tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent visitor logs */}
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-stone-900">
                Recent Visitors
              </CardTitle>
              <Button asChild variant="ghost" size="sm" className="text-emerald-600 text-xs">
                <Link href="/admin/visitors">View all</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {recentLogs.length === 0 ? (
              <p className="text-sm text-stone-400 text-center py-6">No visitor logs yet</p>
            ) : (
              <div className="divide-y divide-stone-100">
                {recentLogs.map((log: VisitorLog) => (
                  <div key={log.id} className="flex items-center gap-3 px-6 py-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-600 text-xs font-semibold shrink-0">
                      {(log.visitorName ?? "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900 truncate">
                        {log.visitorName ?? "Anonymous"} · {log.groupSize} person{log.groupSize !== 1 ? "s" : ""}
                      </p>
                      <p className="text-xs text-stone-500 truncate">{establishmentName(log)}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <Badge variant="outline" className={`text-[10px] rounded-full ${SOURCE_COLORS[log.source] ?? ""}`}>
                        {log.source}
                      </Badge>
                      <span className="text-[10px] text-stone-400">{formatDate(log.visitedAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent feedback */}
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-stone-900">
                Recent Feedback
              </CardTitle>
              <Button asChild variant="ghost" size="sm" className="text-emerald-600 text-xs">
                <Link href="/admin/feedback">View all</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {recentFeedback.length === 0 ? (
              <p className="text-sm text-stone-400 text-center py-6">No feedback yet</p>
            ) : (
              <div className="divide-y divide-stone-100">
                {recentFeedback.map((fb: FeedbackItem) => (
                  <div key={fb.id} className="flex items-center gap-3 px-6 py-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-600 text-xs font-semibold shrink-0">
                      {(fb.visitorName ?? "A").charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900">
                        {fb.visitorName ?? "Anonymous"} · {fb.rating}★
                      </p>
                      <p className="text-xs text-stone-500 truncate">{fb.spot.name}</p>
                    </div>
                    <Badge variant="outline" className={`text-[10px] rounded-full ${SENTIMENT_COLORS[fb.sentiment as FeedbackSentiment]}`}>
                      {fb.sentiment}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { href: "/admin/reports", icon: FileBarChart, label: "Generate Report", color: "text-emerald-600" },
          { href: "/api/reports/export?type=visitors", icon: Download, label: "Export Visitors", color: "text-sky-600" },
          { href: "/api/reports/export?type=feedback", icon: Download, label: "Export Feedback", color: "text-amber-600" },
          { href: "/admin/audit-logs", icon: FileBarChart, label: "View Audit Logs", color: "text-stone-600" },
        ].map(({ href, icon: Icon, label, color }) => (
          <a
            key={href}
            href={href}
            className="flex items-center gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3 text-sm font-medium text-stone-700 hover:border-stone-300 hover:bg-stone-50 transition-colors"
          >
            <Icon className={`h-4 w-4 ${color}`} />
            {label}
          </a>
        ))}
      </div>
    </div>
  )
}
