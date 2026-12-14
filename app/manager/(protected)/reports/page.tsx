import type { Metadata } from "next"
import { Store, FileBarChart, Download, Users, MessageSquare, BarChart3 } from "lucide-react"
import type { LucideIcon } from "lucide-react"
import { requireManager } from "@/lib/auth/require-manager"
import { getManagerSpot } from "@/lib/auth/ownership"
import { getManagerSpotAnalytics } from "@/lib/services/reports.service"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { formatNumber } from "@/lib/utils/format"

interface ReportExport {
  label: string
  href: string
  variant: "outline" | "default"
}

interface ReportCard {
  icon: LucideIcon
  title: string
  desc: string
  iconBg: string
  iconColor: string
  exports: ReportExport[]
}

export const metadata: Metadata = {
  title: "Reports",
  description: "Download visitor and feedback reports for your assigned spot.",
}

interface ManagerReportsPageProps {
  searchParams: Promise<{ spotId?: string }>
}

export default async function ManagerReportsPage({ searchParams }: ManagerReportsPageProps) {
  await requireManager()
  const { spotId } = await searchParams
  const spot = await getManagerSpot(spotId)

  if (!spot) {
    return (
      <div>
        <PageHeader title="Reports" />
        <EmptyState
          icon={Store}
          title="No spot assigned"
          description="You need an assigned tourist spot to generate reports."
        />
      </div>
    )
  }

  const analytics = await getManagerSpotAnalytics(spot.id)

  const today = new Date().toISOString().split("T")[0]
  const sixMonthsAgo = new Date()
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
  const sixMonthsAgoStr = sixMonthsAgo.toISOString().split("T")[0]

  const REPORT_CARDS = [
    {
      icon: Users,
      title: "Visitor Log Report",
      desc: "Complete visitor check-in records with demographics, group sizes, and origin data.",
      iconBg: "bg-emerald-100",
      iconColor: "text-emerald-600",
      exports: [
        {
          label: "Export CSV",
          href: `/api/reports/export?type=visitors&format=csv&spotId=${spot.id}`,
          variant: "outline" as const,
        },
        {
          label: "Export Excel",
          href: `/api/reports/export?type=visitors&format=excel&spotId=${spot.id}`,
          variant: "default" as const,
        },
      ],
    },
    {
      icon: MessageSquare,
      title: "Feedback Report",
      desc: "All visitor reviews and ratings with sentiment analysis for your destination.",
      iconBg: "bg-sky-100",
      iconColor: "text-sky-600",
      exports: [
        {
          label: "Export CSV",
          href: `/api/reports/export?type=feedback&format=csv&spotId=${spot.id}`,
          variant: "outline" as const,
        },
        {
          label: "Export Excel",
          href: `/api/reports/export?type=feedback&format=excel&spotId=${spot.id}`,
          variant: "default" as const,
        },
      ],
    },
    {
      icon: BarChart3,
      title: "Monthly Summary (Last 6 Months)",
      desc: "Comprehensive tourism statistics report including visitor trends and feedback summary.",
      iconBg: "bg-violet-100",
      iconColor: "text-violet-600",
      exports: [
        {
          label: "Export Excel Report",
          href: `/api/reports/export?type=report&format=excel&spotId=${spot.id}&dateFrom=${sixMonthsAgoStr}&dateTo=${today}`,
          variant: "default" as const,
        },
      ],
    },
  ]

  return (
    <div>
      <PageHeader
        title="Reports"
        description={`Download operational reports for ${spot.name}`}
      />

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-6">
        <div className="rounded-2xl border border-stone-200 bg-white p-4 text-center">
          <p className="text-2xl font-bold text-emerald-600">{formatNumber(analytics.totalLogs)}</p>
          <p className="text-xs text-stone-500 mt-0.5">Total Visitor Groups</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 text-center">
          <p className="text-2xl font-bold text-sky-600">{formatNumber(analytics.totalFeedback)}</p>
          <p className="text-xs text-stone-500 mt-0.5">Total Reviews</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4 text-center col-span-2 sm:col-span-1">
          <p className="text-2xl font-bold text-amber-600">
            {analytics.avgRating > 0 ? analytics.avgRating.toFixed(1) : "—"}
          </p>
          <p className="text-xs text-stone-500 mt-0.5">Average Rating</p>
        </div>
      </div>

      <Separator className="mb-6" />

      {/* Report cards */}
      <div className="space-y-4">
        {(REPORT_CARDS as ReportCard[]).map(({ icon: Icon, title, desc, iconBg, iconColor, exports }) => (
          <Card key={title} className="rounded-2xl border-stone-200">
            <CardHeader className="pb-3">
              <div className="flex items-start gap-4">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconBg}`}>
                  <Icon className={`h-5 w-5 ${iconColor}`} />
                </div>
                <div className="flex-1">
                  <CardTitle className="text-base font-semibold text-stone-900">{title}</CardTitle>
                  <p className="text-sm text-stone-500 mt-0.5 leading-relaxed">{desc}</p>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-0">
              <div className="flex flex-wrap gap-2">
                {exports.map((exp: ReportExport) => (
                  <Button
                    key={exp.label}
                    asChild
                    variant={exp.variant}
                    size="sm"
                    className={`rounded-xl h-9 ${exp.variant === "default" ? "bg-emerald-600 hover:bg-emerald-700 text-white" : ""}`}
                  >
                    <a href={exp.href} download>
                      <Download className="mr-1.5 h-3.5 w-3.5" />
                      {exp.label}
                    </a>
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        <div className="flex items-start gap-2">
          <FileBarChart className="h-4 w-4 mt-0.5 shrink-0 text-amber-600" />
          <p>
            Reports only include data for <strong>{spot.name}</strong>. Contact the system admin for cross-destination reports or custom date ranges.
          </p>
        </div>
      </div>
    </div>
  )
}
