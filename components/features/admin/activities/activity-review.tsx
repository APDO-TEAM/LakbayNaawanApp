"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Check, CheckCircle2, ChevronRight, Clock3, Layers, Loader2, Search, X, XCircle } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { OTHER_REASON, REJECTION_REASONS } from "@/lib/validations/activity-offering.schema"
import { reviewThingToDoAction } from "@/app/admin/(protected)/activities/actions"
import { ActivityCell, StatusBadge, STATUS_LABEL, submittedDate, ThingToDoDetails, type ApprovalStatus, type ThingToDoRow } from "@/components/features/things-to-do/thing-to-do-details"

/** Things to Do – Activity Review (#246): the Admin reviews every spot's activities; approve or reject only. */
export function ActivityReview({ rows, highlight }: { rows: ThingToDoRow[]; highlight?: string }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [q, setQ] = useState("")
  const [spot, setSpot] = useState("")
  const [status, setStatus] = useState<ApprovalStatus | "">("")
  const [openId, setOpenId] = useState<string | null>(highlight && rows.some((r) => r.id === highlight) ? highlight : null)
  const [rejecting, setRejecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const open = rows.find((r) => r.id === openId) ?? null
  const spots = useMemo(() => [...new Set(rows.map((r) => r.spotName))].sort(), [rows])
  const count = (s: ApprovalStatus) => rows.filter((r) => r.approvalStatus === s).length
  const shown = rows.filter((r) => (!status || r.approvalStatus === status) && (!spot || r.spotName === spot) && r.name.toLowerCase().includes(q.trim().toLowerCase()))

  function review(input: { decision: "APPROVED" } | { decision: "REJECTED"; reason: string }) {
    if (!open) return
    setError(null)
    startTransition(async () => {
      const r = await reviewThingToDoAction(open.id, input)
      if (!r.success) { setError(r.error); return }
      setRejecting(false)
      setOpenId(null)
      router.refresh()
    })
  }

  const stats = [
    { label: "Total Activities", value: rows.length, icon: Layers, cls: "bg-emerald-50 text-emerald-700", filter: "" as const },
    { label: "Pending Approval", value: count("PENDING"), icon: Clock3, cls: "bg-amber-50 text-amber-600", filter: "PENDING" as const },
    { label: "Approved", value: count("APPROVED"), icon: CheckCircle2, cls: "bg-emerald-50 text-emerald-700", filter: "APPROVED" as const },
    { label: "Rejected", value: count("REJECTED"), icon: XCircle, cls: "bg-red-50 text-red-600", filter: "REJECTED" as const },
  ]

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <button key={s.label} type="button" onClick={() => setStatus(s.filter)} aria-pressed={status === s.filter}
            className={cn("flex items-center gap-3 rounded-2xl border bg-white p-4 text-left transition", status === s.filter ? "border-emerald-400 ring-1 ring-emerald-300" : "border-stone-200 hover:border-emerald-200")}>
            <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", s.cls)}><s.icon className="h-6 w-6" /></span>
            <span><span className="block text-2xl font-bold text-stone-900">{s.value}</span><span className="block text-sm text-stone-600">{s.label}</span></span>
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input aria-label="Search activity" placeholder="Search activity..." value={q} onChange={(e) => setQ(e.target.value)} className="rounded-xl pl-9" />
        </div>
        <select aria-label="Tourist Spot" value={spot} onChange={(e) => setSpot(e.target.value)} className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm sm:w-52">
          <option value="">All Tourist Spots</option>
          {spots.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as ApprovalStatus | "")} className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm sm:w-48">
          <option value="">All Status</option>
          {(["PENDING", "APPROVED", "REJECTED"] as const).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
        <table className="w-full text-sm" aria-label="Activities to review">
          <thead className="bg-stone-50 text-left text-stone-700">
            <tr><th className="hidden w-10 px-3 py-3 sm:table-cell">#</th><th className="px-3 py-3">Activity</th><th className="hidden px-3 py-3 lg:table-cell">Tourist Spot</th><th className="hidden px-3 py-3 xl:table-cell">Submitted By</th><th className="hidden px-3 py-3 md:table-cell">Date Submitted</th><th className="px-3 py-3">Status</th><th className="w-8" /></tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {shown.map((r, i) => {
              const when = submittedDate(r.submittedAt)
              return (
                <tr key={r.id} tabIndex={0} aria-label={`Open ${r.name}`} onClick={() => setOpenId(r.id)} onKeyDown={(e) => { if (e.key === "Enter") setOpenId(r.id) }}
                  className={cn("cursor-pointer hover:bg-emerald-50/60", openId === r.id && "bg-emerald-50")}>
                  <td className="hidden px-3 py-3 sm:table-cell">{i + 1}</td>
                  <td className="px-3 py-3"><ActivityCell row={r} /><p className="mt-1 text-xs text-stone-500 lg:hidden">{r.spotName}</p></td>
                  <td className="hidden px-3 py-3 lg:table-cell">{r.spotName}</td>
                  <td className="hidden px-3 py-3 xl:table-cell">{r.submittedBy ?? "—"}</td>
                  <td className="hidden px-3 py-3 md:table-cell"><p>{when.date}</p><p>{when.time}</p></td>
                  <td className="px-3 py-3"><StatusBadge status={r.approvalStatus} /></td>
                  <td className="pr-3"><ChevronRight className="h-5 w-5 text-stone-500" /></td>
                </tr>
              )
            })}
            {shown.length === 0 && <tr><td colSpan={7} className="px-3 py-8 text-center text-stone-500">No activities to show.</td></tr>}
          </tbody>
        </table>
      </div>

      {open && !rejecting && (
        <ThingToDoDetails row={open} onClose={() => { setOpenId(null); setError(null) }} actions={<>
          {error && <p role="alert" className="col-span-2 text-sm text-red-600">{error}</p>}
          {open.approvalStatus === "PENDING" ? (
            <button type="button" disabled={isPending} onClick={() => review({ decision: "APPROVED" })} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}Approve
            </button>
          ) : (
            <button type="button" onClick={() => setOpenId(null)} className="rounded-xl border border-stone-300 py-2.5 text-sm font-semibold text-stone-700">Close</button>
          )}
          {open.approvalStatus === "REJECTED" ? (
            <p className="self-center text-xs text-stone-500">Waiting for the manager to correct and resubmit it.</p>
          ) : (
            <button type="button" disabled={isPending} onClick={() => { setError(null); setRejecting(true) }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"><X className="h-4 w-4" />Reject</button>
          )}
        </>} />
      )}
      {open && rejecting && <RejectDialog name={open.name} pending={isPending} error={error} onCancel={() => setRejecting(false)} onConfirm={(reason) => review({ decision: "REJECTED", reason })} />}
    </div>
  )
}

function RejectDialog({ name, pending, error, onCancel, onConfirm }: { name: string; pending: boolean; error: string | null; onCancel: () => void; onConfirm: (reason: string) => void }) {
  const [choice, setChoice] = useState<string>("")
  const [other, setOther] = useState("")
  const reason = choice === OTHER_REASON ? other.trim() : choice
  return (
    <Dialog open onOpenChange={(o) => { if (!o && !pending) onCancel() }}>
      <DialogContent className="sm:max-w-md">
        <DialogTitle className="flex items-center gap-2 text-xl font-bold text-stone-900"><XCircle className="h-6 w-6 text-red-600" />Reject Activity</DialogTitle>
        <DialogDescription className="text-sm text-stone-600">Select why {name} is not suitable for the Naawan Tourism website.</DialogDescription>
        <div role="radiogroup" aria-label="Rejection reason" className="space-y-2">
          {[...REJECTION_REASONS, OTHER_REASON].map((r) => (
            <label key={r} className="flex cursor-pointer items-center gap-3 text-sm text-stone-800">
              <input type="radio" name="rejectReason" value={r} checked={choice === r} onChange={() => setChoice(r)} className="h-4 w-4 accent-emerald-600" />{r}
            </label>
          ))}
        </div>
        {choice === OTHER_REASON && (
          <div className="space-y-1">
            <label htmlFor="otherReason" className="text-sm font-semibold text-stone-900">Explain the reason <span className="text-red-500">*</span></label>
            <Textarea id="otherReason" rows={3} maxLength={300} value={other} onChange={(e) => setOther(e.target.value)} placeholder="Tell the manager what to correct." autoFocus />
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onCancel} disabled={pending} className="rounded-xl border border-stone-300 py-2.5 text-sm font-semibold text-stone-700">Cancel</button>
          <button type="button" disabled={pending || reason.length < 3} onClick={() => onConfirm(reason)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50">
            {pending && <Loader2 className="h-4 w-4 animate-spin" />}Confirm Rejection
          </button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
