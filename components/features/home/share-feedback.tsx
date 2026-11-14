"use client"

import { useState, useTransition } from "react"
import { CheckCircle2, Loader2, Lock, MessageSquareHeart } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { shareTourismFeedbackAction } from "@/app/(public)/share-feedback/actions"
import { newSubmissionKey } from "@/lib/utils/submission-key"

/** Homepage "Share Your Feedback" (#165): feedback to Naawan Tourism, seen only by admins. */
export function ShareFeedback() {
  const [message, setMessage] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [key, setKey] = useState(newSubmissionKey)
  const [isPending, startTransition] = useTransition()

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!message.trim()) { setError("Please write your feedback first."); return }
    startTransition(async () => {
      const r = await shareTourismFeedbackAction({ message }, key)
      if (!r.success) { setError(r.error); return }
      setSent(true)
      setMessage("")
      setKey(newSubmissionKey())
    })
  }

  return (
    <section aria-label="Share Your Feedback" className="relative pb-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-8 overflow-hidden rounded-[2rem] border border-emerald-100 bg-white p-6 shadow-sm sm:p-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><MessageSquareHeart className="h-7 w-7" /></span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-stone-900">Share Your Feedback</h2>
            <p className="mt-2 max-w-md text-stone-600">Help us improve Naawan Tourism. We&apos;d love to hear your thoughts and suggestions.</p>
          </div>
          {sent ? (
            <div role="status" className="flex flex-col items-center rounded-2xl bg-emerald-50 px-6 py-10 text-center">
              <CheckCircle2 className="h-10 w-10 text-emerald-600" />
              <p className="mt-3 text-lg font-bold text-stone-900">Thank you for your feedback!</p>
              <p className="mt-1 text-sm text-stone-600">The Naawan Tourism Office will read it.</p>
              <button type="button" onClick={() => setSent(false)} className="mt-4 text-sm font-semibold text-emerald-700 hover:underline">Send another</button>
            </div>
          ) : (
            <form onSubmit={submit} noValidate aria-label="Share Your Feedback form" className="space-y-3">
              <label htmlFor="tourismFeedback" className="sr-only">Your feedback</label>
              <Textarea id="tourismFeedback" value={message} onChange={(e) => { setMessage(e.target.value); setError(null) }} rows={5} maxLength={2000}
                placeholder="Write your feedback or suggestions here..." className="rounded-2xl border-stone-200 bg-stone-50 text-base" />
              {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
              <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="flex items-center gap-1.5 text-xs text-stone-500"><Lock className="h-3.5 w-3.5" />Your feedback will only be viewed by Naawan Tourism administrators.</p>
                <Button type="submit" disabled={isPending} className="rounded-full bg-emerald-700 px-6 text-white hover:bg-emerald-800">
                  {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Submit Feedback"}
                </Button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  )
}
