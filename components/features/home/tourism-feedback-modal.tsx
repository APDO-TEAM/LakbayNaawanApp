"use client"

import { useState, useTransition } from "react"
import { CheckCircle2, Loader2, MessageCircleMore, Send, Star } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { shareTourismFeedbackAction } from "@/app/(public)/share-feedback/actions"
import { newSubmissionKey } from "@/lib/utils/submission-key"

const TYPES = [["SUGGESTION", "Suggestion"], ["COMMENDATION", "Commendation"], ["CONCERN", "Concern"]] as const
const MAX = 500

/**
 * Naawan Tourism Feedback (#244, the approved compact pop-up): a small button at the hero's bottom right
 * opens it. Optional 1–5 stars, a required type, up to 500 characters. No sign-in; only the Tourism
 * Office sees it (never establishment managers).
 */
export function TourismFeedbackButton({ variant = "chip" }: { variant?: "chip" | "hero" }) {
  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState<number | null>(null)
  const [hover, setHover] = useState<number | null>(null)
  const [type, setType] = useState<(typeof TYPES)[number][0] | null>(null)
  const [message, setMessage] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [key, setKey] = useState(newSubmissionKey)
  const [isPending, startTransition] = useTransition()

  function reset() { setRating(null); setType(null); setMessage(""); setError(null); setSent(false) }

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!type) { setError("Choose a feedback type."); return }
    if (!message.trim()) { setError("Please write your feedback first."); return }
    startTransition(async () => {
      const r = await shareTourismFeedbackAction({ message, rating, feedbackType: type }, key)
      if (!r.success) { setError(r.error); return }
      setSent(true)
      setKey(newSubmissionKey())
    })
  }

  return (
    <>
      <button type="button" onClick={() => { reset(); setOpen(true) }} aria-label="Naawan Tourism Feedback"
        className={variant === "hero"
          // #382: beside Plan My Itinerary, the same height — light green with dark green text and icon
          ? "inline-flex h-[60px] items-center gap-2.5 rounded-2xl bg-[#E8F5EE] px-7 text-lg font-bold text-[#115C35] shadow-xl shadow-black/20 transition hover:bg-[#d6efe0] focus:outline-none focus-visible:ring-4 focus-visible:ring-emerald-300 [text-shadow:none]"
          : "inline-flex items-center gap-2.5 rounded-full border border-white/70 bg-white/95 px-5 py-3 text-sm font-semibold text-emerald-800 shadow-lg transition hover:bg-white sm:text-base"}>
        <MessageCircleMore className="h-6 w-6" /><span className="sm:hidden">Feedback</span><span className="hidden sm:inline">Naawan Tourism Feedback</span>
      </button>
      <Dialog open={open} onOpenChange={(o) => { if (!isPending) setOpen(o) }}>
        <DialogContent className="sm:max-w-lg">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700"><MessageCircleMore className="h-6 w-6" /></span>
            <div>
              <DialogTitle className="text-xl font-bold text-stone-900">Naawan Tourism Feedback</DialogTitle>
              <DialogDescription className="text-sm text-stone-600">Share your experience, suggestions, or concerns about Naawan Tourism.</DialogDescription>
            </div>
          </div>
          {sent ? (
            <div role="status" className="space-y-3 py-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <p className="font-semibold text-stone-900">Thank you! Your feedback was sent to the Naawan Tourism Office.</p>
              <button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold">Close</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate aria-label="Naawan Tourism Feedback" className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm font-semibold text-stone-900">Rating <span className="font-normal text-stone-500">(Optional)</span></span>
                <div role="radiogroup" aria-label="Rating" className="flex gap-1" onMouseLeave={() => setHover(null)}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`}
                      onMouseEnter={() => setHover(n)} onClick={() => setRating(rating === n ? null : n)}>
                      <Star className={cn("h-7 w-7", (hover ?? rating ?? 0) >= n ? "fill-amber-400 text-amber-400" : "text-stone-300")} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <span id="fbType" className="text-sm font-semibold text-stone-900">Feedback Type <span className="text-red-500">*</span></span>
                <div role="radiogroup" aria-labelledby="fbType" className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {TYPES.map(([v, l]) => (
                    <label key={v} className={cn("flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium", type === v ? "border-emerald-500 bg-emerald-50 text-emerald-900" : "border-stone-200 text-stone-700 hover:bg-stone-50")}>
                      <input type="radio" name="feedbackType" value={v} checked={type === v} onChange={() => setType(v)} className="h-4 w-4 accent-emerald-600" />{l}
                    </label>
                  ))}
                </div>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="fbMessage" className="text-sm font-semibold text-stone-900">Your Feedback <span className="text-red-500">*</span></label>
                <div className="relative">
                  <Textarea id="fbMessage" value={message} maxLength={MAX} rows={4} placeholder="Write your feedback here..." onChange={(e) => setMessage(e.target.value)} className="resize-none rounded-xl pb-6" />
                  <span aria-live="polite" className="absolute bottom-2 right-3 text-xs text-stone-400">{message.length} / {MAX}</span>
                </div>
              </div>
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <div className="flex justify-center gap-3">
                <button type="button" onClick={() => setOpen(false)} disabled={isPending} className="rounded-xl border border-stone-300 bg-stone-50 px-6 py-2.5 text-sm font-semibold text-stone-700">Cancel</button>
                <button type="submit" disabled={isPending || !message.trim() || !type} className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Submit Feedback
                </button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
