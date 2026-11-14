import { PeakVisitorAnalytics, type PeakParams } from "@/components/features/analytics/peak-visitor-analytics"
import type { Metadata } from "next"
import Link from "next/link"
import { Store } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerEstablishments, type ManagedEstablishmentSummary } from "@/lib/auth/ownership"
import { getManagerDashboard } from "@/lib/services/manager-dashboard.service"
import { EmptyState } from "@/components/shared/empty-state"
import { VisitorTrendChart } from "@/components/features/analytics/visitor-trend-chart"
import { MetricCard, trendFrom } from "@/components/features/analytics/metric-card"
import { DemographicSummaryCard } from "@/components/features/analytics/demographic-summary-card"
import { QRSourceCard } from "@/components/features/analytics/qr-source-card"
import { PeakHourChart } from "@/components/features/analytics/peak-hour-chart"
import { PeakDayChart } from "@/components/features/analytics/peak-day-chart"
import { SentimentPieChart } from "@/components/features/analytics/sentiment-pie-chart"
import { DashboardGreeting, Panel, SentimentTag, SourceTag, ActivityRow } from "@/components/features/dashboard/dashboard-blocks"
import { formatNumber, formatDate } from "@/lib/utils/format"
import type { UserRole } from "@/types/user"

export const metadata: Metadata = {
  title: "Manager Dashboard",
}

const TYPE_ROUTES = { SPOT: "/manager/spot", DINING: "/manager/dining", ACCOMMODATION: "/manager/accommodations" } as const
const TYPE_ID_PARAM = { SPOT: "spotId", DINING: "diningId", ACCOMMODATION: "accommodationId" } as const
const TYPE_LABEL = { SPOT: "Tourist Spot", DINING: "Dining", ACCOMMODATION: "Accommodation" } as const

function establishmentHref(e: ManagedEstablishmentSummary) {
  return `${TYPE_ROUTES[e.type]}?${TYPE_ID_PARAM[e.type]}=${e.id}`
}

/**
 * The Manager Dashboard for every manager — one establishment or several, any type
 * (Revision Report v4 §9: it never redirects to My Establishments). Visitor analytics
 * cover tourist spots and accommodations; reviews cover all three types.
 */
export default async function ManagerDashboardPage({ searchParams }: { searchParams: Promise<PeakParams> }) {
  const session = await requireManager()
  const role = session.user.role as UserRole
  const description = "Here's an overview of your establishment's performance."

  if (role === "ADMIN") {
    return <PageHeader title="Manager Dashboard" description="Sign in with a manager account to see establishment analytics." />
  }

  const establishments = await getManagerEstablishments()

  if (establishments.length === 0) {
    return (
      <div className="space-y-4">
        <DashboardGreeting role="Manager" name={session.user.name} description={description} />
        <EmptyState icon={Store} title="No establishment assigned" description="Contact the system administrator to assign an establishment to your account." />
      </div>
    )
  }

  const d = await getManagerDashboard(session.user.id)
  // Peak Visitor Analytics covers only this manager's own tourist spots (#167)
  const mySpots = establishments.filter((e) => e.type === "SPOT").map((e) => ({ id: e.id, name: e.name }))
  const peakParams = await searchParams
  const hasVisitors = establishments.some((e) => e.type !== "DINING")
  const visitorSeries = d.trend.map((t) => t.visitors)

  return (
    <div className="space-y-4">
      <DashboardGreeting role="Manager" name={session.user.name} description={establishments.length > 1 ? "Here's an overview of your establishments' performance." : description} />

      <section aria-label="Your establishments" className="flex flex-wrap gap-2">
        {establishments.map((e) => (
          <Link key={`${e.type}:${e.id}`} href={establishmentHref(e)}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 hover:border-emerald-300 hover:text-emerald-800">
            {e.name} <span className="text-stone-400">· {TYPE_LABEL[e.type]}</span>
          </Link>
        ))}
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {hasVisitors && (
          <>
            <MetricCard title="Visitors This Month" value={formatNumber(d.monthlyLogs)} subtitle={`${formatNumber(d.monthlyHeadcount)} headcount`} trend={trendFrom(visitorSeries)} spark={visitorSeries} />
            <MetricCard title="Total Visitor Groups" value={formatNumber(d.totalLogs)} subtitle="All time" />
          </>
        )}
        <MetricCard title="Average Rating" value={d.avgRating > 0 ? d.avgRating.toFixed(1) : "—"} subtitle={`${formatNumber(d.reviewCount)} approved reviews`} />
        <MetricCard title="Negative Feedback" value={formatNumber(d.sentiment.NEGATIVE)} subtitle="Needs attention" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {hasVisitors && (
          <Panel title="Visitor Trend (6 Months)" className="lg:col-span-2">
            <VisitorTrendChart data={d.trend} />
          </Panel>
        )}
        <Panel title="Feedback Sentiment" className={hasVisitors ? undefined : "lg:col-span-3"}>
          <SentimentPieChart positive={d.sentiment.POSITIVE} neutral={d.sentiment.NEUTRAL} negative={d.sentiment.NEGATIVE} />
        </Panel>
      </div>

      {hasVisitors && (
        <>
          <Panel title="Visitor Source — QR vs Manual" subtitle="Digital QR scans vs manually entered visitor logs">
            <QRSourceCard qrCount={d.source.qr} manualCount={d.source.manual} qrHeadcount={d.source.qrHeadcount} manualHeadcount={d.source.manualHeadcount} />
          </Panel>
          {/* With no visits the card shows its own titled empty state */}
          {d.demographics.totalHeadcount > 0 ? (
            <Panel title="Visitor Demographics">
              <DemographicSummaryCard
                totalHeadcount={d.demographics.totalHeadcount}
                maleCount={d.demographics.maleCount}
                femaleCount={d.demographics.femaleCount}
                localHeadcount={d.demographics.localHeadcount}
                domesticHeadcount={d.demographics.domesticHeadcount}
                foreignHeadcount={d.demographics.foreignHeadcount}
                topResidences={d.demographics.topResidences}
              />
            </Panel>
          ) : (
          <DemographicSummaryCard
            totalHeadcount={d.demographics.totalHeadcount}
            maleCount={d.demographics.maleCount}
            femaleCount={d.demographics.femaleCount}
            localHeadcount={d.demographics.localHeadcount}
            domesticHeadcount={d.demographics.domesticHeadcount}
            foreignHeadcount={d.demographics.foreignHeadcount}
            topResidences={d.demographics.topResidences}
          />
          )}
          {mySpots.length > 0 && <PeakVisitorAnalytics params={peakParams} spots={mySpots} all={false} />}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel title="Peak Visiting Hours" subtitle="Visitor groups by hour of day"><PeakHourChart data={d.peakHours} /></Panel>
            <Panel title="Visits by Day of Week" subtitle="Weekend vs weekday"><PeakDayChart data={d.peakDays} /></Panel>
          </div>
        </>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {hasVisitors && (
          <Panel title="Recent Visitors" action={<Link href="/manager/visitors" className="text-xs font-semibold text-emerald-700 hover:underline">View all</Link>}>
            {d.recentLogs.length === 0 ? <p className="py-6 text-center text-sm text-stone-400">No visitor logs yet</p> : (
              <ul className="divide-y divide-stone-100">
                {d.recentLogs.map((l) => (
                  <ActivityRow key={l.id} initial={l.visitorName ?? "?"}
                    title={`${l.visitorName ?? "Anonymous"} · ${l.groupSize} person${l.groupSize !== 1 ? "s" : ""}`}
                    meta={l.establishment}
                    right={<><SourceTag source={l.source} /><span className="text-[10px] text-stone-400">{formatDate(l.visitedAt)}</span></>} />
                ))}
              </ul>
            )}
          </Panel>
        )}
        <Panel title="Recent Feedback" className={hasVisitors ? undefined : "lg:col-span-2"}>
          {d.reviews.length === 0 ? <p className="py-6 text-center text-sm text-stone-400">No feedback yet</p> : (
            <ul className="divide-y divide-stone-100">
              {d.reviews.map((r) => (
                <ActivityRow key={r.id} initial={r.visitorName ?? "A"}
                  title={<Link href={r.href} className="hover:underline">{`${r.visitorName?.trim() || "Anonymous"} · ${r.rating}★`}</Link>}
                  meta={r.establishment}
                  right={<><SentimentTag sentiment={r.sentiment} /><span className="text-[10px] text-stone-400">{formatDate(r.createdAt)}</span></>} />
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}
