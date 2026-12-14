import { PeakVisitorAnalytics, type PeakParams } from "@/components/features/analytics/peak-visitor-analytics"
import { prisma } from "@/lib/db/prisma"
import { getTourismFeedback } from "@/lib/services/tourism-feedback.service"
import { getNotifications } from "@/lib/services/notifications.service"
import type { Metadata } from "next"
import Link from "next/link"
import { requireAdmin } from "@/lib/auth/require-admin"
import { getAdminDashboardMetrics, getVisitorTrendFor } from "@/lib/services/reports.service"
import { getVisitorLogs, establishmentName } from "@/lib/services/visitor-logs.service"
import { MetricCard } from "@/components/features/analytics/metric-card"
import { VisitorTrendChart } from "@/components/features/analytics/visitor-trend-chart"
import { DashboardGreeting, Panel, SourceTag, ActivityRow } from "@/components/features/dashboard/dashboard-blocks"
import { formatNumber, formatDate } from "@/lib/utils/format"
import { cn } from "@/lib/utils"

type VisitorLog = Awaited<ReturnType<typeof getVisitorLogs>>["logs"][number]
type Params = PeakParams & { trend?: string }

const TRENDS = [["week", "This Week"], ["month", "This Month"], ["year", "This Year"]] as const

export const metadata: Metadata = {
  title: "Admin Dashboard",
}

/**
 * The Admin Dashboard as a quick overview (#245, the adviser's recommendation): four essential
 * numbers, one Visitor Trends chart, a compact Peak Visitor summary and Recent Activity. Demographics,
 * top destinations, peak hours/days and the detailed peak charts are in Reports → Detailed Analytics.
 */
export default async function AdminDashboardPage({ searchParams }: { searchParams: Promise<Params> }) {
  const session = await requireAdmin()
  const params = await searchParams
  const trendKey = TRENDS.some(([k]) => k === params.trend) ? (params.trend as "week" | "month" | "year") : "month"
  const peakSpots = await prisma.touristSpot.findMany({ where: { status: "PUBLISHED" }, select: { id: true, name: true }, orderBy: { name: "asc" } })
  const [metrics, trend, { logs: recentLogs }, feedback, notifications, concerns] = await Promise.all([
    getAdminDashboardMetrics(),
    getVisitorTrendFor(trendKey),
    getVisitorLogs({ page: 1, pageSize: 4 }),
    getTourismFeedback({ page: 1, pageSize: 4 }),
    getNotifications(session.user.id, 20).then((n) => n.filter((x) => !x.isRead).slice(0, 4)),
    // Concerns not yet read need attention (#244 feedback types)
    prisma.tourismFeedback.count({ where: { feedbackType: "CONCERN", isRead: false } }),
  ])
  // Links keep the other filters
  const trendHref = (k: string) => {
    const q = new URLSearchParams(Object.entries(params).filter(([, v]) => typeof v === "string") as [string, string][])
    q.set("trend", k)
    return `/admin?${q}`
  }

  return (
    <div className="space-y-4">
      <DashboardGreeting role="Admin" name={session.user.name} description="Here's an overview of Naawan's tourism performance." />

      {/* Four essential numbers, from the records; no mini-charts or percentages */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MetricCard title="Total Visitors" value={formatNumber(metrics.totalHeadcount)} subtitle={`From ${formatNumber(metrics.totalVisitorLogs)} visitor check-ins`} />
        <MetricCard title="Active Tourist Spots" value={formatNumber(metrics.activeSpots)} subtitle="Published destinations" />
        <MetricCard title="Generated Itineraries" value={formatNumber(metrics.totalItineraries)} subtitle="Saved itineraries" />
        <MetricCard title="Naawan Tourism Feedback" value={formatNumber(feedback.total)} subtitle={feedback.unread ? `${formatNumber(feedback.unread)} unread${concerns ? ` · ${formatNumber(concerns)} concern${concerns === 1 ? "" : "s"}` : ""}` : "All read"} />
      </div>

      <Panel title="Visitor Trends" subtitle={`Visitor check-ins and visitors · ${trend.label}`}
        action={
          <nav aria-label="Visitor Trends period" className="flex rounded-lg border border-stone-200 p-0.5 text-xs font-semibold">
            {TRENDS.map(([k, label]) => (
              <Link key={k} href={trendHref(k)} scroll={false} aria-current={trendKey === k ? "true" : undefined}
                className={cn("rounded-md px-2.5 py-1", trendKey === k ? "bg-emerald-600 text-white" : "text-stone-600 hover:bg-stone-50")}>{label}</Link>
            ))}
          </nav>
        }>
        <VisitorTrendChart data={trend.data} />
      </Panel>

      {/* Busiest weekday, date and month with their filters; the daily/monthly charts are in Reports */}
      <PeakVisitorAnalytics params={params} spots={peakSpots} all compact detailsHref="/admin/reports#detailed-analytics" />

      <section aria-label="Recent Activity" className="rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold text-stone-900">Recent Activity</h2>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:divide-x lg:divide-stone-100">
          <div>
            <div className="flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Latest Visitor Records</h3><Link href="/admin/visitors" className="text-xs font-semibold text-emerald-700 hover:underline">View All</Link></div>
            {recentLogs.length === 0 ? <p className="py-4 text-sm text-stone-400">No visitor records yet</p> : (
              <ul className="divide-y divide-stone-100">
                {recentLogs.map((log: VisitorLog) => (
                  <ActivityRow key={log.id} initial={establishmentName(log)}
                    title={`${log.groupSize} visitor${log.groupSize !== 1 ? "s" : ""} · ${establishmentName(log)}`}
                    meta={formatDate(log.visitedAt)}
                    right={<SourceTag source={log.source} />} />
                ))}
              </ul>
            )}
          </div>
          <div className="lg:pl-4">
            <div className="flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Recent Tourism Feedback</h3><Link href="/admin/tourism-feedback" className="text-xs font-semibold text-emerald-700 hover:underline">View All</Link></div>
            {feedback.items.length === 0 ? <p className="py-4 text-sm text-stone-400">No feedback yet</p> : (
              <ul className="divide-y divide-stone-100">
                {feedback.items.map((fb) => (
                  <li key={fb.id} className="py-2.5">
                    <Link href={`/admin/tourism-feedback?highlight=${fb.id}#tf-${fb.id}`} className="block hover:text-emerald-800">
                      <p className={cn("line-clamp-1 text-sm", fb.isRead ? "text-stone-600" : "font-semibold text-stone-900")}>{fb.message}</p>
                      <p className="text-[11px] text-stone-400">{formatDate(fb.createdAt)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="lg:pl-4">
            <div className="flex items-center justify-between"><h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Needs Attention</h3><Link href="/admin/notifications" className="text-xs font-semibold text-emerald-700 hover:underline">View All</Link></div>
            {notifications.length === 0 ? <p className="py-4 text-sm text-stone-400">Nothing new</p> : (
              <ul className="divide-y divide-stone-100">
                {notifications.map((n) => (
                  <li key={n.id} className="py-2.5">
                    <Link href={n.link ?? "/admin/notifications"} className="block hover:text-emerald-800">
                      <p className="line-clamp-1 text-sm font-semibold text-stone-900">{n.title}</p>
                      <p className="line-clamp-1 text-[11px] text-stone-500">{n.message}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}
