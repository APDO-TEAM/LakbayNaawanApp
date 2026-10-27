import type { Metadata } from "next"
import type React from "react"
import Link from "next/link"
import { MessageSquare, Star, Download, ThumbsUp, Minus, ThumbsDown } from "lucide-react"
type FeedbackSentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE"
import { getFeedback } from "@/lib/services/feedback.service"
import { getFeedbackSummary } from "@/lib/services/reports.service"
import { getSpotOptions } from "@/lib/services/tourist-spots.service"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { SpotFilterSelect } from "@/components/shared/spot-filter-select"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table"
import { formatDate, formatNumber } from "@/lib/utils/format"
import { ModerationButtons } from "./moderation-buttons"
import { ReviewPhotos } from "@/components/features/reviews/review-photos"
import { RemovedRecordNotice } from "@/components/shared/removed-record-notice"

type FeedbackItem = Awaited<ReturnType<typeof getFeedback>>["feedback"][number]

export const metadata: Metadata = {
  title: "Feedback",
  description: "View all visitor feedback across destinations.",
}

interface PageProps {
  searchParams: Promise<{ highlight?: string; search?: string; rating?: string; sentiment?: string; spot?: string; page?: string }>
}

const SENTIMENT_COLORS: Record<FeedbackSentiment, string> = {
  POSITIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  NEUTRAL: "bg-amber-50 text-amber-700 border-amber-200",
  NEGATIVE: "bg-red-50 text-red-700 border-red-200",
}

export default async function AdminFeedbackPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")

  const spotId = params.spot && params.spot !== "ALL" ? params.spot : undefined

  const [{ feedback, totalPages, pinMissing }, summary, spots] = await Promise.all([
    getFeedback({
      pinId: params.highlight,
      spotId,
      search: params.search,
      rating: params.rating && params.rating !== "ALL" ? Number(params.rating) : "ALL",
      sentiment: params.sentiment && params.sentiment !== "ALL" ? (params.sentiment as FeedbackSentiment) : "ALL",
      page,
      pageSize: 20,
    }),
    getFeedbackSummary(undefined, undefined, spotId),
    getSpotOptions(),
  ])

  const filteredSpotName = spotId ? spots.find((s) => s.id === spotId)?.name : undefined
  const overallTotal = summary.total
  const posCount = summary.positive
  const negCount = summary.negative
  const neuCount = summary.neutral

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    Object.entries({ ...params, ...overrides }).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/admin/feedback?${p.toString()}`
  }

  return (
    <div>
      {pinMissing && <RemovedRecordNotice what="review" />}
      <PageHeader
        title="Visitor Feedback"
        description={
          filteredSpotName
            ? `${overallTotal} review${overallTotal !== 1 ? "s" : ""} for ${filteredSpotName}`
            : `${overallTotal} total review${overallTotal !== 1 ? "s" : ""} across all spots`
        }
      >
        <Button asChild variant="outline" size="sm" className="rounded-xl">
          <a
            href={`/api/reports/export?type=feedback&format=excel${spotId ? `&spotId=${spotId}` : ""}`}
            download
          >
            <Download className="mr-2 h-4 w-4 text-sky-600" />
            Export Excel
          </a>
        </Button>
      </PageHeader>

      {/* Summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
        {[
          { label: "Total Reviews", value: formatNumber(overallTotal), icon: MessageSquare, color: "text-stone-600", bg: "bg-stone-50" },
          { label: "Positive", value: formatNumber(posCount), icon: ThumbsUp, color: "text-emerald-600", bg: "bg-emerald-50" },
          { label: "Neutral", value: formatNumber(neuCount), icon: Minus, color: "text-amber-600", bg: "bg-amber-50" },
          { label: "Negative", value: formatNumber(negCount), icon: ThumbsDown, color: "text-red-600", bg: "bg-red-50" },
        ].map(({ label, value, icon: Icon, color, bg }: { label: string; value: string; icon: React.FC<{ className?: string }>; color: string; bg: string }) => (
          <div key={label} className="bg-white rounded-2xl border border-stone-200 p-4 flex items-center gap-3">
            <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${bg} shrink-0`}>
              <Icon className={`h-5 w-5 ${color}`} />
            </div>
            <div>
              <p className="text-xl font-bold text-stone-900">{value}</p>
              <p className="text-xs text-stone-500">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <form className="flex-1 max-w-sm" action="/admin/feedback" method="GET">
          {params.spot && <input type="hidden" name="spot" value={params.spot} />}
          {params.sentiment && <input type="hidden" name="sentiment" value={params.sentiment} />}
          <Input name="search" placeholder="Search feedback…" defaultValue={params.search ?? ""} />
        </form>
        <SpotFilterSelect
          spots={spots}
          value={spotId ?? "ALL"}
          basePath="/admin/feedback"
          params={params}
        />
        <div className="flex flex-wrap gap-2">
          {["ALL", "POSITIVE", "NEUTRAL", "NEGATIVE"].map((s: string) => (
            <Link
              key={s}
              href={buildUrl({ sentiment: s === "ALL" ? undefined : s, page: "1" })}
              className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors ${
                (params.sentiment ?? "ALL") === s
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
              }`}
            >
              {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
            </Link>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden overflow-x-auto">
        {feedback.length === 0 ? (
          <EmptyState icon={MessageSquare} title="No feedback yet" description="Visitor feedback submitted via QR codes will appear here." className="py-12" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Visitor</TableHead>
                <TableHead className="hidden md:table-cell">Spot</TableHead>
                <TableHead>Rating</TableHead>
                <TableHead className="hidden sm:table-cell">Sentiment</TableHead>
                <TableHead className="hidden lg:table-cell">Comment</TableHead>
                <TableHead className="hidden xl:table-cell">Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {feedback.map((fb: FeedbackItem) => (
                <TableRow key={fb.id} id={`fb-${fb.id}`} aria-current={params.highlight === fb.id ? "true" : undefined} className={`scroll-mt-24 hover:bg-stone-50 ${params.highlight === fb.id ? "bg-amber-50 outline outline-2 -outline-offset-2 outline-amber-400" : ""}`}>
                  <TableCell className="text-sm font-medium text-stone-900">{fb.visitorName ?? "Anonymous"}</TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-600">{fb.spot.name}</TableCell>
                  <TableCell>
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                      <span className="text-sm font-medium text-stone-900">{fb.rating}</span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <Badge variant="outline" className={`text-xs rounded-full ${SENTIMENT_COLORS[fb.sentiment as FeedbackSentiment]}`}>
                      {fb.sentiment}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm text-stone-500 max-w-[220px]">
                    <p className="truncate">{fb.comment ?? "—"}</p>
                    <ReviewPhotos urls={fb.photoUrls} size="sm" />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-sm text-stone-500">{formatDate(fb.createdAt)}</TableCell>
                  <TableCell>
                    <Badge
                      variant="outline"
                      className={`text-xs rounded-full whitespace-nowrap ${fb.isApproved ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}
                    >
                      {fb.isApproved ? "Approved" : "Pending"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    <ModerationButtons id={fb.id} isApproved={fb.isApproved} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm text-stone-500">
          <p>Page {page} of {totalPages}</p>
          <div className="flex gap-2">
            {page > 1 && <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={buildUrl({ page: String(page - 1) })}>Previous</Link></Button>}
            {page < totalPages && <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={buildUrl({ page: String(page + 1) })}>Next</Link></Button>}
          </div>
        </div>
      )}
    </div>
  )
}
