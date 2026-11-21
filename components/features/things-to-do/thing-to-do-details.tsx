"use client"

import { useState, type ReactNode } from "react"
import Image from "next/image"
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, Clock, Clock3, DoorOpen, Info, MapPin, User, XCircle } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { cn } from "@/lib/utils"

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED"

export interface ThingToDoRow {
  id: string
  name: string
  photoUrls: string[]
  description: string
  accessInfo: string | null
  bestTimeToVisit: string | null
  visitorTips: string | null
  approvalStatus: ApprovalStatus
  rejectionReason: string | null
  spotName: string
  submittedBy?: string | null
  submittedAt: string
}

const STATUS: Record<ApprovalStatus, { label: string; icon: typeof Clock3; cls: string }> = {
  PENDING: { label: "Pending Approval", icon: Clock3, cls: "border-amber-200 bg-amber-50 text-amber-700" },
  APPROVED: { label: "Approved", icon: CheckCircle2, cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  REJECTED: { label: "Rejected", icon: XCircle, cls: "border-red-200 bg-red-50 text-red-600" },
}
export const STATUS_LABEL = Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.label])) as Record<ApprovalStatus, string>

export function StatusBadge({ status }: { status: ApprovalStatus }) {
  const s = STATUS[status]
  return <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold", s.cls)}><s.icon className="h-3.5 w-3.5" />{s.label}</span>
}

const fmt = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" })
export function submittedDate(iso: string) {
  const p = fmt.formatToParts(new Date(iso))
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? ""
  return { date: `${get("month")} ${get("day")}, ${get("year")}`, time: `${get("hour")}:${get("minute")} ${get("dayPeriod")}` }
}

/** A table row of activity name + photo + short description (both portals). */
export function ActivityCell({ row }: { row: ThingToDoRow }) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-stone-100">
        {row.photoUrls[0] && <Image src={row.photoUrls[0]} alt="" fill sizes="80px" className="object-cover" />}
      </div>
      <div className="min-w-0">
        <p className="font-semibold text-stone-900">{row.name}</p>
        <p className="text-xs text-stone-500 line-clamp-2">{row.description}</p>
      </div>
    </div>
  )
}

/** Activity Details panel (#246): opened by clicking a row; the portal passes its own actions. */
export function ThingToDoDetails({ row, onClose, actions }: { row: ThingToDoRow; onClose: () => void; actions: ReactNode }) {
  const [i, setI] = useState(0)
  const n = row.photoUrls.length
  const when = submittedDate(row.submittedAt)
  const info = [
    { icon: DoorOpen, label: "Entrance / Access", value: row.accessInfo },
    { icon: Clock, label: "Best Time to Visit", value: row.bestTimeToVisit },
    { icon: Info, label: "Visitor Tips", value: row.visitorTips },
  ].filter((x) => x.value)
  return (
    <Dialog open onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-md" aria-label="Activity Details">
        <DialogTitle className="text-xl font-bold text-stone-900">Activity Details</DialogTitle>
        <DialogDescription className="sr-only">Details of {row.name}</DialogDescription>
        {n > 0 && (
          <div className="relative aspect-[16/9] overflow-hidden rounded-xl bg-stone-100">
            <Image src={row.photoUrls[i]} alt={`${row.name} photo ${i + 1}`} fill sizes="448px" className="object-cover" />
            {n > 1 && (
              <>
                <button type="button" aria-label="Previous photo" onClick={() => setI((i - 1 + n) % n)} className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-1 text-white"><ChevronLeft className="h-5 w-5" /></button>
                <button type="button" aria-label="Next photo" onClick={() => setI((i + 1) % n)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/40 p-1 text-white"><ChevronRight className="h-5 w-5" /></button>
                <span className="absolute bottom-2 right-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">{i + 1} / {n}</span>
              </>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h3 className="text-lg font-bold text-stone-900">{row.name}</h3>
          <StatusBadge status={row.approvalStatus} />
        </div>
        <ul className="space-y-1 text-sm text-stone-700">
          <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-stone-500" />Tourist Spot: {row.spotName}</li>
          {row.submittedBy && <li className="flex items-center gap-2"><User className="h-4 w-4 text-stone-500" />Submitted by: {row.submittedBy}</li>}
          <li className="flex items-center gap-2"><Calendar className="h-4 w-4 text-stone-500" />Date Submitted: {when.date} – {when.time}</li>
        </ul>
        {row.approvalStatus === "REJECTED" && row.rejectionReason && (
          <div role="note" aria-label="Admin's Rejection Reason" className="flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm">
            <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div><p className="font-semibold text-red-700">Admin&apos;s Rejection Reason</p><p className="text-stone-700">{row.rejectionReason}</p></div>
          </div>
        )}
        <div className="rounded-xl border border-stone-200 p-3 text-sm">
          <p className="font-semibold text-stone-900">Description</p>
          <p className="whitespace-pre-line text-stone-700">{row.description}</p>
        </div>
        {info.length > 0 && (
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 text-sm">
            {info.map((x) => (
              <li key={x.label} className="flex gap-2 px-3 py-2"><x.icon className="mt-0.5 h-4 w-4 shrink-0 text-stone-600" /><span><span className="font-semibold text-stone-900">{x.label}:</span> <span className="whitespace-pre-line text-stone-700">{x.value}</span></span></li>
            ))}
          </ul>
        )}
        <div className="grid grid-cols-2 gap-3 pt-1">{actions}</div>
      </DialogContent>
    </Dialog>
  )
}
