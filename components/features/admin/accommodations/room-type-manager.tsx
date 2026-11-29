"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { BedDouble, Plus, Trash2, Save, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  createRoomTypeAction,
  updateRoomTypeAction,
  deleteRoomTypeAction,
} from "@/app/admin/(protected)/accommodations/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { notify } from "@/components/shared/toast"

interface RoomType {
  id: string
  name: string
  description: string | null
  capacity: number
  pricePerNight: number
  isAvailable: boolean
}

interface RoomTypeManagerProps {
  accommodationId: string
  initialRoomTypes: RoomType[]
}

interface DraftRow {
  id?: string
  name: string
  description: string
  capacity: string
  pricePerNight: string
  isAvailable: boolean
}

function toDraft(rt: RoomType): DraftRow {
  return {
    id: rt.id,
    name: rt.name,
    description: rt.description ?? "",
    capacity: String(rt.capacity),
    pricePerNight: String(rt.pricePerNight),
    isAvailable: rt.isAvailable,
  }
}

export function RoomTypeManager({ accommodationId, initialRoomTypes }: RoomTypeManagerProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [rows, setRows] = useState<DraftRow[]>(initialRoomTypes.map(toDraft))
  const [error, setError] = useState<string | null>(null)
  const [savingIdx, setSavingIdx] = useState<number | null>(null)

  function addRow() {
    setRows((prev) => [...prev, { name: "", description: "", capacity: "2", pricePerNight: "", isAvailable: true }])
  }

  async function removeRow(idx: number) {
    const row = rows[idx]
    if (!row.id) {
      setRows((prev) => prev.filter((_, i) => i !== idx))
      return
    }
    if (!(await confirm({ title: "Delete this room?", description: "The room and its rate are removed from the accommodation.", confirmLabel: "Delete Room", tone: "danger" }))) return
    startTransition(async () => {
      notify(await deleteRoomTypeAction(row.id!, accommodationId), "Deleted successfully.")
      setRows((prev) => prev.filter((_, i) => i !== idx))
      router.refresh()
    })
  }

  function updateRow(idx: number, patch: Partial<DraftRow>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
  }

  function saveRow(idx: number) {
    setError(null)
    const row = rows[idx]
    if (!row.name.trim()) {
      setError("Room type name is required.")
      return
    }
    const capacity = parseInt(row.capacity, 10)
    const pricePerNight = parseFloat(row.pricePerNight)
    if (isNaN(capacity) || capacity < 1) {
      setError("Capacity must be at least 1.")
      return
    }
    if (isNaN(pricePerNight) || pricePerNight < 0) {
      setError("Price per night must be a valid non-negative number.")
      return
    }

    const payload = {
      name: row.name.trim(),
      description: row.description.trim() || undefined,
      capacity,
      pricePerNight,
      isAvailable: row.isAvailable,
    }

    setSavingIdx(idx)
    startTransition(async () => {
      const result = row.id
        ? await updateRoomTypeAction(row.id, accommodationId, payload)
        : await createRoomTypeAction(accommodationId, payload)
      setSavingIdx(null)
      if (!result.success) {
        setError(result.error)
        return
      }
      router.refresh()
    })
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50">
          <BedDouble className="h-5 w-5 text-sky-600" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-stone-900">Room Types</h3>
          <p className="text-xs text-stone-500">Available room types, capacity, and nightly rates.</p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {rows.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-stone-200 px-6 py-8 text-center">
            <BedDouble className="h-8 w-8 text-stone-300 mx-auto mb-2" />
            <p className="text-sm text-stone-500">No room types added yet.</p>
          </div>
        )}

        <div className="space-y-3">
          {rows.map((row, idx) => (
            <div key={row.id ?? `new-${idx}`} className="rounded-xl border border-stone-200 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Input
                  placeholder="Room type name (e.g. Deluxe Double)"
                  value={row.name}
                  onChange={(e) => updateRow(idx, { name: e.target.value })}
                />
                <Input
                  placeholder="Description (optional)"
                  value={row.description}
                  onChange={(e) => updateRow(idx, { description: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-center">
                <Input
                  type="number"
                  min={1}
                  placeholder="Capacity"
                  value={row.capacity}
                  onChange={(e) => updateRow(idx, { capacity: e.target.value })}
                />
                <Input
                  type="number"
                  min={0}
                  placeholder="Price / night (₱)"
                  value={row.pricePerNight}
                  onChange={(e) => updateRow(idx, { pricePerNight: e.target.value })}
                />
                <div className="flex items-center gap-2">
                  <input
                    id={`avail-${idx}`}
                    type="checkbox"
                    checked={row.isAvailable}
                    onChange={(e) => updateRow(idx, { isAvailable: e.target.checked })}
                    className="h-4 w-4 rounded border-stone-300 text-emerald-600"
                  />
                  <label htmlFor={`avail-${idx}`} className="text-xs text-stone-600">Active (shown publicly)</label>
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => removeRow(idx)}
                  disabled={isPending}
                  className="rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Remove
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => saveRow(idx)}
                  disabled={isPending}
                  className="rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
                >
                  {isPending && savingIdx === idx ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5 mr-1" />
                  )}
                  Save
                </Button>
              </div>
            </div>
          ))}
        </div>

        <Button type="button" variant="outline" size="sm" onClick={addRow} className="rounded-xl gap-2">
          <Plus className="h-4 w-4" />
          Add Room Type
        </Button>

        {error && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{error}</p>
        )}
      </div>
    </div>
  )
}
