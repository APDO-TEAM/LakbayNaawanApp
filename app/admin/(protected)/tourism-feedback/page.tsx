import type { Metadata } from "next"
import Link from "next/link"
import { MessageSquareHeart } from "lucide-react"
import { requireAdmin } from "@/lib/auth/require-admin"
import { FEEDBACK_TYPE_LABELS, getTourismFeedback } from "@/lib/services/tourism-feedback.service"
import { PageHeader } from "@/components/shared/page-header"
import { EmptyState } from "@/components/shared/empty-state"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { MarkRead } from "./mark-read"

export const metadata: Metadata = { title: "Naawan Tourism Feedback" }

// Feedback sent to Naawan Tourism from the public homepage, newest first (#165). Establishment
// reviews aren't here; each establishment's manager handles those.
export default async function TourismFeedbackPage({ searchParams }: { searchParams: Promise<{ search?: string; page?: string; highlight?: string }> }) {
  await requireAdmin()
  const params = await searchParams
  const page = Math.max(1, Number(params.page ?? "1") || 1)
  const { items, total, unread, totalPages } = await getTourismFeedback({ search: params.search, page })
  const when = (d: Date) => d.toLocaleString("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" })
  const pageUrl = (p: number) => `/admin/tourism-feedback?${new URLSearchParams({ ...(params.search ? { search: params.search } : {}), page: String(p) })}`

  return (
    <div>
      <PageHeader title="Naawan Tourism Feedback" description={`${total} message${total !== 1 ? "s" : ""} from the public homepage · ${unread} unread`}>
        {unread > 0 && <MarkRead all />}
      </PageHeader>
      <form className="mb-6 max-w-sm" action="/admin/tourism-feedback" method="GET">
        <Input name="search" placeholder="Search feedback…" defaultValue={params.search ?? ""} aria-label="Search" />
      </form>
      {items.length === 0 ? (
        <EmptyState icon={MessageSquareHeart} title={params.search ? "No feedback matches your search" : "No feedback yet"} description="Feedback sent from the homepage's Share Your Feedback form appears here." className="py-12" />
      ) : (
        <ul aria-label="Naawan Tourism Feedback" className="space-y-3">
          {items.map((f) => (
            <li key={f.id} id={`tf-${f.id}`} data-feedback={f.isRead ? "read" : "unread"} aria-current={params.highlight === f.id ? "true" : undefined}
              className={cn("scroll-mt-24 rounded-2xl border p-4 sm:p-5",
                f.isRead ? "border-stone-200 bg-white" : "border-emerald-200 bg-emerald-50/70",
                params.highlight === f.id && "outline outline-2 -outline-offset-2 outline-amber-400")}>
              <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between sm:gap-3">
                <p className={cn("whitespace-pre-line leading-relaxed", f.isRead ? "text-stone-700" : "font-medium text-stone-900")}>{f.message}</p>
                {!f.isRead && <MarkRead id={f.id} />}
              </div>
              {/* From the homepage pop-up (#244): its type and optional stars */}
              {(f.feedbackType || f.rating) && (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                  {f.feedbackType && <span className={cn("rounded-full border px-2 py-0.5 font-semibold", f.feedbackType === "CONCERN" ? "border-amber-200 bg-amber-50 text-amber-800" : f.feedbackType === "COMMENDATION" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sky-200 bg-sky-50 text-sky-800")}>{FEEDBACK_TYPE_LABELS[f.feedbackType as keyof typeof FEEDBACK_TYPE_LABELS] ?? f.feedbackType}</span>}
                  {f.rating && <span aria-label={`${f.rating} of 5 stars`} className="font-semibold text-amber-600">{"★".repeat(f.rating)}<span className="text-stone-300">{"★".repeat(5 - f.rating)}</span></span>}
                </p>
              )}
              <p className="mt-2 text-xs text-stone-500">{when(f.createdAt)}{!f.isRead && <span className="ml-2 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">New</span>}</p>
            </li>
          ))}
        </ul>
      )}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-sm text-stone-500">
          <p>Page {page} of {totalPages}</p>
          <div className="flex gap-2">
            {page > 1 && <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={pageUrl(page - 1)}>Previous</Link></Button>}
            {page < totalPages && <Button asChild variant="outline" size="sm" className="rounded-lg"><Link href={pageUrl(page + 1)}>Next</Link></Button>}
          </div>
        </div>
      )}
    </div>
  )
}
