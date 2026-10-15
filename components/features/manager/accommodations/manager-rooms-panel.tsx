"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { BedDouble, Plus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { formatCurrency } from "@/lib/utils/format"
import { managerDeleteRoomTypeAction } from "@/app/manager/accommodations/actions"
import { RoomEditDialog, type RoomRecord } from "./room-edit-dialog"

export function ManagerRoomsPanel({ accommodationId, rooms }: { accommodationId: string; rooms: RoomRecord[] }) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [editing, setEditing] = useState<RoomRecord | "new" | null>(null)

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-semibold text-stone-900">Room Accommodations ({rooms.length})</h2>
        <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setEditing("new")}><Plus className="mr-1 h-4 w-4" />Add Room</Button>
      </div>
      {rooms.length === 0 ? (
        <p className="text-sm text-stone-400">No rooms yet.</p>
      ) : (
        <ul className="divide-y divide-stone-100">
          {rooms.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="relative h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-sky-50">
                {r.imageUrls[0] ? <Image src={r.imageUrls[0]} alt={r.name} fill sizes="80px" className="object-cover" /> : <div className="flex h-full items-center justify-center"><BedDouble className="h-5 w-5 text-sky-200" /></div>}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-stone-900">{r.name}</p>
                <p className="text-xs text-stone-500">
                  {[`${r.capacity} people`, r.bedCount || r.bedType ? `${r.bedCount ?? ""} ${r.bedType ?? ""} Bed${(r.bedCount ?? 1) > 1 ? "s" : ""}`.trim() : null, `${formatCurrency(r.pricePerNight)}`].filter(Boolean).join(" | ")}
                </p>
              </div>
              <Badge variant="outline" className={`rounded-full text-xs ${r.isAvailable ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-stone-50 text-stone-500"}`}>{r.isAvailable ? "Active" : "Inactive"}</Badge>
              <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setEditing(r)} aria-label={`Edit ${r.name}`}><Pencil className="mr-1 h-3.5 w-3.5" />Edit</Button>
              <Button size="sm" variant="outline" className="rounded-xl text-red-600 hover:bg-red-50" disabled={isPending} aria-label={`Delete ${r.name}`}
                onClick={() => { if (confirm(`Delete ${r.name}?`)) startTransition(async () => { await managerDeleteRoomTypeAction(r.id, accommodationId); router.refresh() }) }}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <RoomEditDialog key={editing === "new" ? "new" : editing.id} accommodationId={accommodationId} room={editing === "new" ? null : editing} open onClose={() => setEditing(null)} />
      )}
    </div>
  )
}
