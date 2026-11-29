"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { ChevronRight, Pencil, Plus, Search, Trash2 } from "lucide-react"
import { Input } from "@/components/ui/input"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { deleteThingToDoAction } from "@/app/manager/(protected)/activities/actions"
import { ActivityCell, StatusBadge, STATUS_LABEL, submittedDate, ThingToDoDetails, type ApprovalStatus, type ThingToDoRow } from "@/components/features/things-to-do/thing-to-do-details"
import { ThingToDoForm } from "./thing-to-do-form"
import { notify } from "@/components/shared/toast"

/** Things to Do Management (#246): the manager's activities, rows open details; Delete stays in the list. */
export function ThingsToDoManager({ spotId, spotName, rows, highlight }: { spotId: string; spotName: string; rows: ThingToDoRow[]; highlight?: string }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const [q, setQ] = useState("")
  const [status, setStatus] = useState<ApprovalStatus | "">("")
  const [openId, setOpenId] = useState<string | null>(highlight && rows.some((r) => r.id === highlight) ? highlight : null)
  const [form, setForm] = useState<{ editing: ThingToDoRow | null } | null>(null)
  const open = rows.find((r) => r.id === openId) ?? null
  const shown = useMemo(() => rows.filter((r) => (!status || r.approvalStatus === status) && r.name.toLowerCase().includes(q.trim().toLowerCase())), [rows, q, status])

  async function remove(r: ThingToDoRow) {
    const ok = await confirm({
      title: "Delete Activity?",
      description: "Are you sure you want to delete this activity? It will no longer appear on the public website or in your active activity list.",
      confirmLabel: "Delete Activity", cancelLabel: "Cancel", tone: "danger",
    })
    if (ok) startTransition(async () => { notify(await deleteThingToDoAction(r.id), "Deleted successfully."); router.refresh() })
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <Input aria-label="Search activity" placeholder="Search activity..." value={q} onChange={(e) => setQ(e.target.value)} className="rounded-xl pl-9" />
        </div>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as ApprovalStatus | "")} className="h-10 rounded-xl border border-stone-200 bg-white px-3 text-sm sm:w-48">
          <option value="">All Status</option>
          {(["PENDING", "APPROVED", "REJECTED"] as const).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
        </select>
        <button type="button" onClick={() => setForm({ editing: null })} className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800">
          <Plus className="h-4 w-4" />Add Activity
        </button>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          {spotName} doesn&apos;t list any activities yet. Add the activities visitors can do here.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
          <table className="w-full text-sm" aria-label="Activities">
            <thead className="bg-stone-50 text-left text-stone-700">
              <tr><th className="hidden w-10 px-3 py-3 sm:table-cell">#</th><th className="px-3 py-3">Activity</th><th className="hidden px-3 py-3 md:table-cell">Date Submitted</th><th className="px-3 py-3">Status</th><th className="w-20 px-3 py-3"><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {shown.map((r, i) => {
                const when = submittedDate(r.submittedAt)
                return (
                  <tr key={r.id} tabIndex={0} aria-label={`Open ${r.name}`} onClick={() => setOpenId(r.id)} onKeyDown={(e) => { if (e.key === "Enter") setOpenId(r.id) }}
                    className={`cursor-pointer hover:bg-emerald-50/60 ${openId === r.id ? "bg-emerald-50" : ""}`}>
                    <td className="hidden px-3 py-3 sm:table-cell">{i + 1}</td>
                    <td className="px-3 py-3"><ActivityCell row={r} /></td>
                    <td className="hidden px-3 py-3 md:table-cell"><p>{when.date}</p><p>{when.time}</p></td>
                    <td className="px-3 py-3"><StatusBadge status={r.approvalStatus} /></td>
                    <td className="px-3 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button type="button" aria-label={`Delete ${r.name}`} disabled={isPending} onClick={(e) => { e.stopPropagation(); void remove(r) }} className="rounded-lg p-2 text-red-600 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                        <ChevronRight className="h-5 w-5 text-stone-500" />
                      </div>
                    </td>
                  </tr>
                )
              })}
              {shown.length === 0 && <tr><td colSpan={5} className="px-3 py-8 text-center text-stone-500">No activities match.</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {open && !form && (
        <ThingToDoDetails row={open} onClose={() => setOpenId(null)} actions={<>
          <button type="button" onClick={() => setOpenId(null)} className="rounded-xl border border-stone-300 py-2.5 text-sm font-semibold text-stone-700">Cancel</button>
          <button type="button" onClick={() => setForm({ editing: open })} className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 py-2.5 text-sm font-bold text-white hover:bg-emerald-800"><Pencil className="h-4 w-4" />Edit Activity</button>
        </>} />
      )}
      {form && <ThingToDoForm key={form.editing?.id ?? "add"} spotId={spotId} spotName={spotName} editing={form.editing} onClose={() => { setForm(null); setOpenId(null) }} />}
    </div>
  )
}
