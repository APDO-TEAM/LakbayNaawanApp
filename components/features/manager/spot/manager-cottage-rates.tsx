"use client"

import { useState, useTransition } from "react"
import { Home, Plus, Trash2, Save, Loader2, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { upsertManagerCottageRatesAction } from "@/app/manager/spot/actions"

interface CottageRateRow {
  _key: string
  label: string
  description: string
  amount: string
}

interface ManagerCottageRatesProps {
  initialRates: { id: string; label: string; amount: number; description: string | null }[]
}

let _keyCounter = 0
function nextKey() {
  return `new-${++_keyCounter}`
}

export function ManagerCottageRates({ initialRates }: ManagerCottageRatesProps) {
  const [isPending, startTransition] = useTransition()
  const [rows, setRows] = useState<CottageRateRow[]>(() =>
    initialRates.map((r) => ({
      _key: r.id,
      label: r.label,
      description: r.description ?? "",
      amount: r.amount.toString(),
    }))
  )
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  function addRow() {
    setRows((prev) => [...prev, { _key: nextKey(), label: "", description: "", amount: "" }])
    setSuccess(false)
  }

  function removeRow(key: string) {
    setRows((prev) => prev.filter((r) => r._key !== key))
    setSuccess(false)
  }

  function updateRow(key: string, field: keyof Omit<CottageRateRow, "_key">, value: string) {
    setRows((prev) => prev.map((r) => (r._key === key ? { ...r, [field]: value } : r)))
    setSuccess(false)
  }

  function handleSave() {
    setError(null)
    setSuccess(false)

    for (const row of rows) {
      if (!row.label.trim()) {
        setError("Each cottage rate must have a label.")
        return
      }
      const amt = parseFloat(row.amount)
      if (isNaN(amt) || amt <= 0) {
        setError(`Invalid rate for "${row.label}". Enter a positive number.`)
        return
      }
    }

    const payload = rows.map((r) => ({
      label: r.label.trim(),
      amount: parseFloat(r.amount),
      description: r.description.trim() || undefined,
    }))

    startTransition(async () => {
      const result = await upsertManagerCottageRatesAction(payload)
      if (!result.success) {
        setError(result.error)
      } else {
        setSuccess(true)
      }
    })
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50">
          <Home className="h-5 w-5 text-amber-600" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-stone-900">Cottage Rates</h3>
          <p className="text-xs text-stone-500">Set available cottage types and rates per day for tourists.</p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        {/* Hint */}
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-100 px-4 py-3">
          <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700">
            Include <span className="font-semibold">Cottage</span>, <span className="font-semibold">Hut</span>, or{" "}
            <span className="font-semibold">Kubo</span> in the label (e.g., &quot;Small Cottage&quot;) so it appears in the itinerary planner.
          </p>
        </div>

        {/* Rate rows */}
        {rows.length > 0 && (
          <div className="rounded-xl border border-stone-200 overflow-hidden">
            {/* Header */}
            <div className="grid grid-cols-[1fr_1fr_120px_40px] gap-3 px-4 py-2 bg-stone-50 border-b border-stone-200 text-[11px] font-semibold text-stone-500 uppercase tracking-wide">
              <span>Label</span>
              <span>Capacity / Notes</span>
              <span>Rate per Day (₱)</span>
              <span />
            </div>
            <div className="divide-y divide-stone-100">
              {rows.map((row) => (
                <div key={row._key} className="grid grid-cols-[1fr_1fr_120px_40px] gap-3 px-4 py-3 items-center">
                  <Input
                    value={row.label}
                    onChange={(e) => updateRow(row._key, "label", e.target.value)}
                    placeholder="e.g., Small Cottage"
                    className="h-8 text-sm rounded-lg"
                  />
                  <Input
                    value={row.description}
                    onChange={(e) => updateRow(row._key, "description", e.target.value)}
                    placeholder="e.g., 2–4 persons"
                    className="h-8 text-sm rounded-lg"
                  />
                  <Input
                    type="number"
                    min="0"
                    step="50"
                    value={row.amount}
                    onChange={(e) => updateRow(row._key, "amount", e.target.value)}
                    placeholder="500"
                    className="h-8 text-sm rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(row._key)}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {rows.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-stone-200 px-6 py-8 text-center">
            <Home className="h-8 w-8 text-stone-300 mx-auto mb-2" />
            <p className="text-sm text-stone-500">No cottage rates added yet.</p>
            <p className="text-xs text-stone-400 mt-1">Click &ldquo;Add Cottage Type&rdquo; to get started.</p>
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-3 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addRow}
            className="rounded-xl gap-2"
          >
            <Plus className="h-4 w-4" />
            Add Cottage Type
          </Button>

          <Button
            type="button"
            size="sm"
            onClick={handleSave}
            disabled={isPending}
            className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white gap-2 ml-auto"
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            Save Cottage Rates
          </Button>
        </div>

        {error && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{error}</p>
        )}
        {success && (
          <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">
            Cottage rates saved successfully.
          </p>
        )}
      </div>
    </div>
  )
}
