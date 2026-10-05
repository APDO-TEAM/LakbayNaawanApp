import type { Metadata } from "next"
import Link from "next/link"
import Image from "next/image"
import { redirect } from "next/navigation"
import {
  Users, Star, QrCode, TrendingUp, Store, ThumbsDown,
  MapPin, UtensilsCrossed, Hotel, ArrowRight,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { PageHeader } from "@/components/shared/page-header"
import { requireManager } from "@/lib/auth/require-manager"
import {
  getManagerSpot,
  getManagerEstablishments,
  type ManagedEstablishmentSummary,
} from "@/lib/auth/ownership"
import { getManagerSpotAnalytics, getDemographicSummary, getPeakHourData, getPeakDayData } from "@/lib/services/reports.service"
import { getVisitorLogs } from "@/lib/services/visitor-logs.service"
import { getFeedback } from "@/lib/services/feedback.service"
import { EmptyState } from "@/components/shared/empty-state"
import { VisitorTrendChart } from "@/components/features/analytics/visitor-trend-chart"
import { MetricCard } from "@/components/features/analytics/metric-card"
import { DemographicSummaryCard } from "@/components/features/analytics/demographic-summary-card"
import { QRSourceCard } from "@/components/features/analytics/qr-source-card"
import { PeakHourChart } from "@/components/features/analytics/peak-hour-chart"
import { PeakDayChart } from "@/components/features/analytics/peak-day-chart"
import { formatNumber, formatDate } from "@/lib/utils/format"
import type { UserRole } from "@/types/user"
type FeedbackSentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE"

type VisitorLog = Awaited<ReturnType<typeof getVisitorLogs>>["logs"][number]
type FeedbackItem = Awaited<ReturnType<typeof getFeedback>>["feedback"][number]
type TrendItem = Awaited<ReturnType<typeof getManagerSpotAnalytics>>["trend"][number]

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

const TYPE_ICONS = { SPOT: MapPin, DINING: UtensilsCrossed, ACCOMMODATION: Hotel } as const
const TYPE_LABELS = { SPOT: "Tourist Spot", DINING: "Dining", ACCOMMODATION: "Accommodation" } as const
const TYPE_ROUTES = { SPOT: "/manager/spot", DINING: "/manager/dining", ACCOMMODATION: "/manager/accommodations" } as const
const TYPE_ID_PARAM = { SPOT: "spotId", DINING: "diningId", ACCOMMODATION: "accommodationId" } as const

function establishmentHref(e: ManagedEstablishmentSummary) {
  return `${TYPE_ROUTES[e.type]}?${TYPE_ID_PARAM[e.type]}=${e.id}`
}

function EstablishmentPicker({
  establishments,
  managerName,
}: {
  establishments: ManagedEstablishmentSummary[]
  managerName?: string | null
}) {
  return (
    <div>
      <PageHeader
        title={`Welcome, ${managerName?.split(" ")[0] ?? "Manager"}`}
        description={`You manage ${establishments.length} establishments. Pick one to continue.`}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {establishments.map((e) => {
          const Icon = TYPE_ICONS[e.type]
          return (
            <Link
              key={`${e.type}-${e.id}`}
              href={establishmentHref(e)}
              className="group bg-white rounded-2xl border border-stone-200 overflow-hidden hover:border-emerald-300 hover:shadow-sm transition-all"
            >
              <div className="relative aspect-[16/9] bg-stone-100">
                {e.coverImage ? (
                  <Image src={e.coverImage} alt={e.name} fill className="object-cover" sizes="(max-width: 640px) 100vw, 33vw" />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Icon className="h-10 w-10 text-stone-300" />
                  </div>
                )}
                <Badge variant="outline" className="absolute top-2 left-2 rounded-full text-[10px] bg-white/90 border-stone-200">
                  {TYPE_LABELS[e.type]}
                </Badge>
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-stone-900 leading-snug">{e.name}</h3>
                  <ArrowRight className="h-4 w-4 text-stone-300 group-hover:text-emerald-600 transition-colors shrink-0 mt-1" />
                </div>
                <p className="text-xs text-stone-400 mt-1">{e.status.replace("_", " ")}</p>
              </div>
            </Link>
          )
        })}
      </div>
    </div>
  )
}

export default async function ManagerDashboardPage() {
  const session = await requireManager()
  const role = session.user.role as UserRole

  if (role === "ADMIN") {
    return (
      <div>
        <PageHeader title="Manager Dashboard" description="No spot analytics available for admin view." />
      </div>
    )
  }

  const establishments = await getManagerEstablishments()

  if (establishments.length === 0) {
    return (
      <div>
        <PageHeader title={`Welcome, ${session.user.name?.split(" ")[0] ?? "Manager"}`} />
        <EmptyState
          icon={Store}
          title="No establishment assigned"
          description="Contact the system administrator to assign an establishment to your account."
          className="mt-4"
        />
      </div>
    )
  }

  if (establishments.length > 1) {
    return <EstablishmentPicker establishments={establishments} managerName={session.user.name} />
  }

  const only = establishments[0]

  if (only.type !== "SPOT") {
    redirect(establishmentHref(only))
  }

  const spot = await getManagerSpot(only.id)
  if (!spot) return null

  const [analytics, { logs: recentLogs }, { feedback: recentFeedback }, demographics, peakHours, peakDays] = await Promise.all([
    getManagerSpotAnalytics(spot.id),
    getVisitorLogs({ spotId: spot.id, page: 1, pageSize: 5 }),
    getFeedback({ spotId: spot.id, page: 1, pageSize: 5 }),
    getDemographicSummary(undefined, undefined, spot.id),
    getPeakHourData(spot.id),
    getPeakDayData(spot.id),
  ])

  const trendData = analytics.trend.map((t: TrendItem) => ({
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
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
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

      {/* QR vs Manual source */}
      <Card className="rounded-2xl border-stone-200">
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
            qrCount={analytics.bySource.find((s: { source: string; count: number; headcount: number }) => s.source === "QR")?.count ?? 0}
            manualCount={analytics.bySource.find((s: { source: string; count: number; headcount: number }) => s.source === "MANUAL")?.count ?? 0}
            qrHeadcount={analytics.bySource.find((s: { source: string; count: number; headcount: number }) => s.source === "QR")?.headcount ?? 0}
            manualHeadcount={analytics.bySource.find((s: { source: string; count: number; headcount: number }) => s.source === "MANUAL")?.headcount ?? 0}
          />
        </CardContent>
      </Card>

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

      {/* Demographics */}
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
            <p className="text-xs text-stone-400">Visitor groups by hour of day</p>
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

      {/* Recent data */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="rounded-2xl border-stone-200">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base font-semibold text-stone-900">Recent Visitors</CardTitle>
              <Button asChild variant="ghost" size="sm" className="text-emerald-600 text-xs">
                <Link href={`/manager/visitors?spotId=${spot.id}`}>View all</Link>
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
                <Link href={`/manager/feedback?spotId=${spot.id}`}>View all</Link>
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
