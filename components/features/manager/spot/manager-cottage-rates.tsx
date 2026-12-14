"use client"

import { useState, useTransition, useRef } from "react"
import { Home, Plus, Trash2, Save, Loader2, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { upsertManagerCottageRatesAction } from "@/app/manager/(protected)/spot/actions"
import { toast } from "@/components/shared/toast"

interface CottageRateRow {
  label: string
  description: string
  amount: string
}

interface ManagerCottageRatesProps {
  spotId: string
  initialRates: { id: string; label: string; amount: number; description: string | null }[]
}

export function ManagerCottageRates({ spotId, initialRates }: ManagerCottageRatesProps) {
  const [isPending, startTransition] = useTransition()
  const [count, setCount] = useState(initialRates.length)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  // Inputs below are uncontrolled (read from refs at save time, not on every
  // keystroke), so dirtiness can't be derived from `rows` — this flag is set
  // directly by each input's onChange instead.
  const [isDirty, setIsDirty] = useState(false)

  // labelRefs, descRefs, amountRefs indexed by row position
  const labelRefs = useRef<(HTMLInputElement | null)[]>([])
  const descRefs = useRef<(HTMLInputElement | null)[]>([])
  const amountRefs = useRef<(HTMLInputElement | null)[]>([])

  // Track which rows are removed (by original index) for dynamic rows
  const [rows, setRows] = useState<CottageRateRow[]>(() =>
    initialRates.map((r) => ({
      label: r.label,
      description: r.description ?? "",
      amount: String(r.amount),
    }))
  )

  function addRow() {
    setRows((prev) => [...prev, { label: "", description: "", amount: "" }])
    setSuccess(false)
    setIsDirty(true)
  }

  function removeRow(idx: number) {
    setRows((prev) => prev.filter((_, i) => i !== idx))
    setSuccess(false)
    setIsDirty(true)
  }

  function handleSave() {
    setError(null)
    setSuccess(false)

    // Read directly from DOM refs — bypasses any stale React state
    const currentRows = rows.map((_, idx) => ({
      label: (labelRefs.current[idx]?.value ?? "").trim(),
      description: (descRefs.current[idx]?.value ?? "").trim(),
      amount: (amountRefs.current[idx]?.value ?? "").replace(/,/g, "").trim(),
    }))

    for (const row of currentRows) {
      if (!row.label) {
        setError("Each cottage rate must have a label.")
        return
      }
      const amt = parseFloat(row.amount)
      if (!row.amount || isNaN(amt) || amt <= 0) {
        setError(`Invalid rate for "${row.label}". Enter a positive number.`)
        return
      }
    }

    const payload = currentRows.map((r) => ({
      label: r.label,
      amount: parseFloat(r.amount),
      description: r.description || undefined,
    }))

    startTransition(async () => {
      const result = await upsertManagerCottageRatesAction(spotId, payload)
      if (!result.success) { toast.error(result.error);
        setError(result.error)
      } else {
        toast.success("Saved successfully.")
        setSuccess(true)
        setIsDirty(false)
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
        <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-100 px-4 py-3">
          <Info className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700">
            Include <span className="font-semibold">Cottage</span>, <span className="font-semibold">Hut</span>, or{" "}
            <span className="font-semibold">Kubo</span> in the label (e.g., &quot;Small Cottage&quot;) so it appears in the itinerary planner.
          </p>
        </div>

        {rows.length > 0 && (
          <div className="rounded-xl border border-stone-200 overflow-hidden">
            <div className="grid grid-cols-[1fr_1fr_120px_40px] gap-3 px-4 py-2 bg-stone-50 border-b border-stone-200 text-[11px] font-semibold text-stone-500 uppercase tracking-wide">
              <span>Label</span>
              <span>Capacity / Notes</span>
              <span>Rate per Day (₱)</span>
              <span />
            </div>
            <div className="divide-y divide-stone-100">
              {rows.map((row, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_1fr_120px_40px] gap-3 px-4 py-3 items-center">
                  <input
                    ref={(el) => { labelRefs.current[idx] = el }}
                    defaultValue={row.label}
                    placeholder="e.g., Small Cottage"
                    onChange={() => setIsDirty(true)}
                    className="h-8 w-full rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <input
                    ref={(el) => { descRefs.current[idx] = el }}
                    defaultValue={row.description}
                    placeholder="e.g., 2–4 persons"
                    onChange={() => setIsDirty(true)}
                    className="h-8 w-full rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <input
                    ref={(el) => { amountRefs.current[idx] = el }}
                    defaultValue={row.amount}
                    placeholder="e.g. 500"
                    onChange={() => setIsDirty(true)}
                    className="h-8 w-full rounded-lg border border-input bg-transparent px-3 py-1.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <button
                    type="button"
                    onClick={() => removeRow(idx)}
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

          {isDirty && (
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isPending}
              className="rounded-xl bg-amber-600 hover:bg-amber-700 text-white gap-2 ml-auto"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Cottage Rates
            </Button>
          )}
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
