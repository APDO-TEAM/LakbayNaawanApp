import type { Metadata } from "next"
import Link from "next/link"
import { Users, Star, QrCode, TrendingUp, Store, ThumbsDown } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/shared/page-header"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerSpot } from "@/lib/auth/ownership"
import { getManagerSpotAnalytics } from "@/lib/services/reports.service"
import { getVisitorLogs } from "@/lib/services/visitor-logs.service"
import { getFeedback } from "@/lib/services/feedback.service"
import { EmptyState } from "@/components/shared/empty-state"
import { VisitorTrendChart } from "@/components/features/analytics/visitor-trend-chart"
import { MetricCard } from "@/components/features/analytics/metric-card"
import { formatNumber, formatDate } from "@/lib/utils/format"
import type { UserRole } from "@/types/user"
import type { FeedbackSentiment } from "@prisma/client"

export const metadata: Metadata = {
  title: "Manager Dashboard",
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

export default async function ManagerDashboardPage() {
  const session = await requireManager()
  const role = session.user.role as UserRole
  const spot = await getManagerSpot()

  if (!spot && role === "MANAGER") {
    return (
      <div>
        <PageHeader
          title={`Welcome, ${session.user.name?.split(" ")[0] ?? "Manager"}`}
        />
        <EmptyState
          icon={Store}
          title="No tourist spot assigned"
          description="Contact the system administrator to assign a tourist spot to your account."
          className="mt-4"
        />
      </div>
    )
  }

  if (!spot) {
    return (
      <div>
        <PageHeader title="Manager Dashboard" description="No spot analytics available for admin view." />
      </div>
    )
  }

  const [analytics, { logs: recentLogs }, { feedback: recentFeedback }] = await Promise.all([
    getManagerSpotAnalytics(spot.id),
    getVisitorLogs({ spotId: spot.id, page: 1, pageSize: 5 }),
    getFeedback({ spotId: spot.id, page: 1, pageSize: 5 }),
  ])

  const trendData = analytics.trend.map((t) => ({
    month: t.month,
    visitors: t.visitors,
    headcount: 0,
  }))

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome, ${session.user.name?.split(" ")[0] ?? "Manager"}`}
        description={`Managing: ${spot.name}`}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Visitors This Month"
          value={formatNumber(analytics.monthlyLogs)}
          subtitle={`${formatNumber(analytics.monthlyHeadcount)} headcount`}
          icon={TrendingUp}
          iconColor="text-emerald-600"
          iconBg="bg-emerald-50"
        />
        <MetricCard
          title="Total Visitors"
          value={formatNumber(analytics.totalLogs)}
          subtitle="All-time groups"
          icon={Users}
          iconColor="text-sky-600"
          iconBg="bg-sky-50"
        />
        <MetricCard
          title="Average Rating"
          value={analytics.avgRating > 0 ? analytics.avgRating.toFixed(1) + " ★" : "—"}
          subtitle={`${formatNumber(analytics.totalFeedback)} reviews`}
          icon={Star}
          iconColor="text-amber-600"
          iconBg="bg-amber-50"
        />
        <MetricCard
          title="Negative Feedback"
          value={analytics.negativeFeedback}
          subtitle="Needs attention"
          icon={ThumbsDown}
          iconColor="text-red-600"
          iconBg="bg-red-50"
        />
      </div>

      {/* Source breakdown */}
      {analytics.bySource.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {analytics.bySource.map((s) => (
            <div key={s.source} className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-sm ${SOURCE_COLORS[s.source] ?? "bg-stone-50 text-stone-700 border-stone-200"}`}>
              <QrCode className="h-4 w-4" />
              <span className="font-medium">{s.source}</span>
              <span className="text-xs opacity-70">{s.count} groups · {s.headcount} visitors</span>
            </div>
          ))}
        </div>
      )}

      {/* Visitor trend */}
      <Card className="rounded-2xl border-stone-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-stone-900">
            Visitor Trend (6 Months)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <VisitorTrendChart data={trendData} />
        </CardContent>
      </Card>

      {/* Recent data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-stone-900">Recent Visitors</CardTitle>
              <Button asChild variant="ghost" size="sm" className="text-emerald-600 text-xs">
                <Link href="/manager/visitors">View all</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {recentLogs.length === 0 ? (
              <p className="text-sm text-stone-400 text-center py-6">No visitor logs yet</p>
            ) : (
              <div className="divide-y divide-stone-100">
                {recentLogs.map((log) => (
                  <div key={log.id} className="flex items-center gap-3 px-6 py-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-600 text-xs font-semibold shrink-0">
                      {(log.visitorName ?? "?").charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900 truncate">{log.visitorName ?? "Anonymous"}</p>
                      <p className="text-xs text-stone-500">{log.groupSize} person{log.groupSize !== 1 ? "s" : ""} · {formatDate(log.visitedAt)}</p>
                    </div>
                    <Badge variant="outline" className={`text-[10px] rounded-full ${SOURCE_COLORS[log.source] ?? ""}`}>
                      {log.source}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-stone-900">Recent Feedback</CardTitle>
              <Button asChild variant="ghost" size="sm" className="text-emerald-600 text-xs">
                <Link href="/manager/feedback">View all</Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            {recentFeedback.length === 0 ? (
              <p className="text-sm text-stone-400 text-center py-6">No feedback yet</p>
            ) : (
              <div className="divide-y divide-stone-100">
                {recentFeedback.map((fb) => (
                  <div key={fb.id} className="flex items-center gap-3 px-6 py-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-600 text-xs font-semibold shrink-0">
                      {(fb.visitorName ?? "A").charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-stone-900">{fb.visitorName ?? "Anonymous"} · {fb.rating}★</p>
                      <p className="text-xs text-stone-500 truncate">{fb.comment ?? "No comment"}</p>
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
    </div>
  )
}
