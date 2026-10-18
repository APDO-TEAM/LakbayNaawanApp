"use client"

import { Plus, Trash2 } from "lucide-react"

export interface RoomRow {
  category: string
  name: string
  capacity: string
  pricePerNight: string
}

export const EMPTY_ROOM: RoomRow = { category: "", name: "", capacity: "", pricePerNight: "" }

/** Rows with a name and a rate — the ones to save. */
export function filledRooms(rows: RoomRow[]) {
  return rows
    .filter((r) => r.name.trim() && r.pricePerNight !== "")
    .map((r) => ({ category: r.category.trim(), name: r.name.trim(), capacity: Number(r.capacity) || 1, pricePerNight: Number(r.pricePerNight) }))
}

const cell = "h-9 w-full rounded-lg border border-stone-200 bg-white px-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"

/**
 * "Room Accommodations" table on Add Accommodation and on registration —
 * category, room name, capacity, rate per night (Revision Report v2 §6.1/6.2 concept).
 */
export function RoomRowsEditor({ rows, onChange }: { rows: RoomRow[]; onChange: (rows: RoomRow[]) => void }) {
  const set = (i: number, k: keyof RoomRow, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto rounded-xl border border-stone-100">
        <table className="w-full min-w-[620px] text-sm" aria-label="Room accommodations">
          <thead className="bg-stone-50 text-left text-xs font-semibold text-stone-600">
            <tr>
              <th className="px-3 py-2 w-8">#</th>
              <th className="px-3 py-2">Room Category / Type <span className="font-normal text-stone-400">e.g. Pacific Chalet</span></th>
              <th className="px-3 py-2">Room Name <span className="text-red-500">*</span></th>
              <th className="px-3 py-2 w-28">Capacity (Pax)</th>
              <th className="px-3 py-2 w-36">Rate per Night (₱) <span className="text-red-500">*</span></th>
              <th className="px-3 py-2 w-16 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((r, i) => (
              <tr key={i}>
                <td className="px-3 py-2 text-stone-500">{i + 1}</td>
                <td className="px-2 py-2"><input aria-label={`Room ${i + 1} category`} className={cell} placeholder="e.g. Pacific Chalet" value={r.category} onChange={(e) => set(i, "category", e.target.value)} /></td>
                <td className="px-2 py-2"><input aria-label={`Room ${i + 1} name`} className={cell} placeholder="e.g. Pacific Chalet 1" value={r.name} onChange={(e) => set(i, "name", e.target.value)} /></td>
                <td className="px-2 py-2"><input aria-label={`Room ${i + 1} capacity`} type="number" min={1} className={cell} placeholder="e.g. 4" value={r.capacity} onChange={(e) => set(i, "capacity", e.target.value)} /></td>
                <td className="px-2 py-2"><input aria-label={`Room ${i + 1} rate per night`} type="number" min={0} className={cell} placeholder="e.g. 4500" value={r.pricePerNight} onChange={(e) => set(i, "pricePerNight", e.target.value)} /></td>
                <td className="px-2 py-2 text-center">
                  <button type="button" aria-label={`Remove room ${i + 1}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-4 text-center text-sm text-stone-400">No rooms added yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
      <button type="button" onClick={() => onChange([...rows, EMPTY_ROOM])}
        className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800">
        <Plus className="h-4 w-4" />Add Room
      </button>
    </div>
  )
}
