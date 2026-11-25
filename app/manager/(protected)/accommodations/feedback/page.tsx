import { ManagerReviewApproval } from "@/components/features/manager/reviews/review-approval"
import type { Metadata } from "next"
import Link from "next/link"
import { Star, Hotel, MessageSquare } from "lucide-react"
import { getManagerAccommodation } from "@/lib/auth/ownership"
import { getAccommodationFeedback } from "@/lib/services/accommodation-feedback.service"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ManagerAccommodationFeedbackReviewButton } from "@/components/features/manager/accommodations/manager-accommodation-feedback-review-button"
import { ManagerAccommodationReplyForm } from "@/components/features/manager/accommodations/manager-accommodation-reply-form"
import { formatDate } from "@/lib/utils/format"
import { ReviewPhotos } from "@/components/features/reviews/review-photos"
import { RemovedRecordNotice } from "@/components/shared/removed-record-notice"

type FeedbackSentiment = "POSITIVE" | "NEUTRAL" | "NEGATIVE"
type FeedbackItem = Awaited<ReturnType<typeof getAccommodationFeedback>>["feedback"][number]

export const metadata: Metadata = {
  title: "Accommodation Reviews",
  description: "Review visitor feedback for your accommodation.",
}

interface PageProps {
  searchParams: Promise<{ highlight?: string; search?: string; rating?: string; page?: string; accommodationId?: string }>
}

const SENTIMENT_COLORS: Record<FeedbackSentiment, string> = {
  POSITIVE: "bg-emerald-50 text-emerald-700 border-emerald-200",
  NEUTRAL: "bg-amber-50 text-amber-700 border-amber-200",
  NEGATIVE: "bg-red-50 text-red-700 border-red-200",
}

function RatingStars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_: unknown, i: number) => (
        <Star key={i} className={`h-4 w-4 ${i < rating ? "fill-amber-400 text-amber-400" : "text-stone-200"}`} />
      ))}
      <span className="ml-1 text-xs text-stone-500 font-medium">{rating}/5</span>
    </div>
  )
}

export default async function ManagerAccommodationFeedbackPage({ searchParams }: PageProps) {
  const params = await searchParams
  const page = Number(params.page ?? "1")
  const accommodation = await getManagerAccommodation(params.accommodationId)

  if (!accommodation) {
    return (
      <div>
        <PageHeader title="Accommodation Reviews" />
        <EmptyState
          icon={Hotel}
          title="No accommodation assigned"
          description="You need an assigned accommodation to view reviews."
        />
      </div>
    )
  }

  const ratingFilter = params.rating && params.rating !== "ALL" ? Number(params.rating) : "ALL"

  const { feedback, total, totalPages, pinMissing } = await getAccommodationFeedback({
      pinId: params.highlight,
    accommodationId: accommodation.id,
    search: params.search,
    rating: ratingFilter,
    page,
    pageSize: 15,
  })

  function buildUrl(overrides: Record<string, string | undefined>) {
    const p = new URLSearchParams()
    const merged = { ...params, ...overrides }
    Object.entries(merged).forEach(([k, v]) => { if (v) p.set(k, v) })
    return `/manager/accommodations/feedback?${p.toString()}`
  }

  return (
    <div>
      {pinMissing && <RemovedRecordNotice what="review" />}
      <PageHeader
        title="Accommodation Reviews"
        description={`${total} review${total !== 1 ? "s" : ""} for ${accommodation.name}`}
       />

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <form className="flex-1 max-w-sm" action="/manager/accommodations/feedback" method="GET">
          {params.rating && <input type="hidden" name="rating" value={params.rating} />}
          <Input name="search" placeholder="Search reviews…" defaultValue={params.search ?? ""} />
        </form>
        <div className="flex flex-wrap gap-2">
          {["ALL", "5", "4", "3", "2", "1"].map((r: string) => (
            <Link
              key={r}
              href={buildUrl({ rating: r === "ALL" ? undefined : r, page: "1" })}
              className={`px-3 py-1.5 rounded-xl text-sm font-medium border transition-colors ${
                (params.rating ?? "ALL") === r
                  ? "bg-stone-900 text-white border-stone-900"
                  : "bg-white text-stone-600 border-stone-200 hover:border-stone-400"
              }`}
            >
              {r === "ALL" ? "All" : `${r}★`}
            </Link>
          ))}
        </div>
      </div>

      {feedback.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No reviews yet"
          description="Visitor reviews for your accommodation will appear here once submitted."
        />
      ) : (
        <div className="space-y-3">
          {feedback.map((fb: FeedbackItem) => (
            <div
              key={fb.id}
              id={`fb-${fb.id}`}
              aria-current={params.highlight === fb.id ? "true" : undefined}
              className={`scroll-mt-24 bg-white rounded-2xl border p-5 ${params.highlight === fb.id ? "border-amber-400 ring-2 ring-amber-300" : "border-stone-200"}`}
            >
              <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span className="text-sm font-semibold text-stone-900">{fb.visitorName ?? "Anonymous"}</span>
                    <Badge variant="outline" className={`text-xs rounded-full ${SENTIMENT_COLORS[fb.sentiment as FeedbackSentiment]}`}>
                      {fb.sentiment}
                    </Badge>
                    <Badge
                      variant="outline"
                      className={`text-xs rounded-full ${fb.isApproved ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-stone-50 text-stone-500 border-stone-200"}`}
                    >
                      {fb.isApproved ? "Approved" : "Awaiting Approval"}
                    </Badge>
                    {fb.isReviewed && (
                      <Badge variant="outline" className="text-xs rounded-full bg-stone-50 text-stone-500">
                        Reviewed
                      </Badge>
                    )}
                  </div>
                  <RatingStars rating={fb.rating} />
                  {fb.comment && <p className="text-sm text-stone-600 mt-2 leading-relaxed">{fb.comment}</p>}
                  <ReviewPhotos urls={fb.photoUrls} />
                  <p className="text-xs text-stone-400 mt-2">{formatDate(fb.createdAt)}</p>

                  {fb.managerReply && (
                    <div className="mt-3 rounded-xl border border-sky-200 bg-sky-50 p-3">
                      <p className="text-xs font-semibold text-sky-700 mb-1">Establishment Response</p>
                      <p className="text-sm text-sky-800 leading-relaxed">{fb.managerReply}</p>
                      {fb.repliedAt && <p className="text-xs text-sky-500 mt-1">{formatDate(fb.repliedAt)}</p>}
                    </div>
                  )}

                  <ManagerAccommodationReplyForm feedbackId={fb.id} currentReply={fb.managerReply ?? null} />
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <ManagerReviewApproval kind="ACCOMMODATION" id={fb.id} isApproved={fb.isApproved} />
                  {!fb.isReviewed && <ManagerAccommodationFeedbackReviewButton feedbackId={fb.id} />}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-between mt-6 text-sm text-stone-500">
          <p>Page {page} of {totalPages}</p>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href={buildUrl({ page: String(page - 1) })}>Previous</Link>
              </Button>
            )}
            {page < totalPages && (
              <Button asChild variant="outline" size="sm" className="rounded-lg">
                <Link href={buildUrl({ page: String(page + 1) })}>Next</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
