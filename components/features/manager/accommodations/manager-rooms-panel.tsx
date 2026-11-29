"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { BedDouble, Plus, Pencil, Trash2, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { formatCurrency } from "@/lib/utils/format"
import { bedsLabel } from "@/lib/utils/rooms"
import { cn } from "@/lib/utils"
import { managerDeleteRoomTypeAction } from "@/app/manager/(protected)/accommodations/actions"
import { RoomEditDialog, type RoomRecord } from "./room-edit-dialog"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { notify } from "@/components/shared/toast"

const PAGE_SIZES = [5, 10, 20]

/** Room Accommodations table with Add / Edit / Delete (Revision Report v2 §6.9). */
export function ManagerRoomsPanel({ accommodationId, rooms }: { accommodationId: string; rooms: RoomRecord[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [editing, setEditing] = useState<RoomRecord | "new" | null>(null)
  const [pageSize, setPageSize] = useState(PAGE_SIZES[0])
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(rooms.length / pageSize))
  const current = Math.min(page, pages)
  const shown = rooms.slice((current - 1) * pageSize, current * pageSize)

  return (
    <section aria-label="Room Accommodations" className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 font-semibold text-stone-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700"><BedDouble className="h-4 w-4" /></span>
          Room Accommodations <span className="text-sm font-normal text-stone-400">({rooms.length})</span>
        </h2>
        <Button size="sm" className="rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white" onClick={() => setEditing("new")}><Plus className="mr-1 h-4 w-4" />Add Room</Button>
      </div>
      {rooms.length === 0 ? (
        <p className="text-sm text-stone-400">No rooms yet.</p>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-stone-100">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-stone-50 text-left text-xs font-semibold text-stone-500">
                <tr>
                  <th className="px-3 py-2.5 w-8">#</th>
                  <th className="px-3 py-2.5">Room Name</th>
                  <th className="px-3 py-2.5">Photo</th>
                  <th className="px-3 py-2.5">Capacity</th>
                  <th className="px-3 py-2.5">Beds</th>
                  <th className="px-3 py-2.5">Price (per night)</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {shown.map((r, i) => (
                  <tr key={r.id}>
                    <td className="px-3 py-2.5 text-stone-500">{(current - 1) * pageSize + i + 1}</td>
                    <td className="px-3 py-2.5 font-medium text-stone-900">{r.name}</td>
                    <td className="px-3 py-2.5">
                      <div className="relative h-11 w-16 overflow-hidden rounded-md bg-emerald-50">
                        {r.imageUrls[0] ? <Image src={r.imageUrls[0]} alt={r.name} fill sizes="64px" className="object-cover" /> : <div className="flex h-full items-center justify-center"><BedDouble className="h-4 w-4 text-emerald-200" /></div>}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-stone-600">{r.capacity} {r.capacity === 1 ? "person" : "people"}</td>
                    <td className="px-3 py-2.5 text-stone-600">{bedsLabel(r) ?? "—"}</td>
                    <td className="px-3 py-2.5 font-semibold text-stone-900">{formatCurrency(r.pricePerNight)}</td>
                    <td className="px-3 py-2.5">
                      <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-semibold", r.isAvailable ? "bg-emerald-50 text-emerald-700" : "bg-stone-100 text-stone-500")}>{r.isAvailable ? "Active" : "Inactive"}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="outline" className="rounded-lg" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}><Pencil className="mr-1 h-3.5 w-3.5" />Edit</Button>
                        <Button size="sm" variant="outline" className="rounded-lg border-red-200 text-red-600 hover:bg-red-50" disabled={isPending} aria-label={`Delete ${r.name}`}
                          onClick={async () => { if (await confirm({ title: `Delete ${r.name}?`, description: "The room is removed from your accommodation and the public page.", confirmLabel: "Delete Room", tone: "danger" })) startTransition(async () => { notify(await managerDeleteRoomTypeAction(r.id, accommodationId), "Room deleted successfully."); router.refresh() }) }}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {rooms.length > PAGE_SIZES[0] && (
            <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
              <label className="flex items-center gap-2 text-stone-500">Show
                <select value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }} className="rounded-lg border border-stone-200 bg-white px-2 py-1">
                  {PAGE_SIZES.map((n) => <option key={n} value={n}>{n} per page</option>)}
                </select>
              </label>
              <div className="flex items-center gap-1">
                <Button size="sm" variant="outline" className="h-8 w-8 p-0 rounded-lg" disabled={current === 1} onClick={() => setPage(current - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Button>
                {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                  <Button key={n} size="sm" variant={n === current ? "default" : "outline"} className={cn("h-8 w-8 p-0 rounded-lg", n === current && "bg-emerald-700 hover:bg-emerald-800 text-white")} onClick={() => setPage(n)}>{n}</Button>
                ))}
                <Button size="sm" variant="outline" className="h-8 w-8 p-0 rounded-lg" disabled={current === pages} onClick={() => setPage(current + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </>
      )}
      {editing && (
        <RoomEditDialog key={editing === "new" ? "new" : editing.id} accommodationId={accommodationId} room={editing === "new" ? null : editing} open onClose={() => setEditing(null)} />
      )}
    </section>
  )
}
