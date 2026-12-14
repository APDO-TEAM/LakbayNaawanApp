"use client"

import { useState, useTransition } from "react"
import { Ticket, Plus, Trash2, Save, Loader2, Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  FEE_SCHEDULE_DAY_TYPES,
  FEE_SCHEDULE_DAY_TYPE_LABELS,
} from "@/lib/validations/fee-schedule.schema"
import { replaceFeeSchedulesAction } from "@/app/admin/(protected)/destinations/actions"
import type { FeeScheduleDayType } from "@prisma/client"
import { toast } from "@/components/shared/toast"

interface ScheduleRow {
  name: string
  dayType: FeeScheduleDayType
  wholeDay: boolean
  startTime: string
  endTime: string
  adultFee: string
  childFee: string
  seniorFee: string
  isActive: boolean
}

interface EntranceFeeScheduleManagerProps {
  spotId: string
  initialSchedules: {
    name: string
    dayType: FeeScheduleDayType
    startTime: string | null
    endTime: string | null
    adultFee: number
    childFee: number
    seniorFee: number
    isActive: boolean
  }[]
}

function toRow(s: EntranceFeeScheduleManagerProps["initialSchedules"][number]): ScheduleRow {
  return {
    name: s.name,
    dayType: s.dayType,
    wholeDay: !s.startTime || !s.endTime,
    startTime: s.startTime ?? "",
    endTime: s.endTime ?? "",
    adultFee: String(s.adultFee),
    childFee: String(s.childFee),
    seniorFee: String(s.seniorFee),
    isActive: s.isActive,
  }
}

const EMPTY_ROW: ScheduleRow = {
  name: "",
  dayType: "DAILY",
  wholeDay: true,
  startTime: "",
  endTime: "",
  adultFee: "",
  childFee: "",
  seniorFee: "",
  isActive: true,
}

export function EntranceFeeScheduleManager({ spotId, initialSchedules }: EntranceFeeScheduleManagerProps) {
  const [isPending, startTransition] = useTransition()
  const [rows, setRows] = useState<ScheduleRow[]>(() => initialSchedules.map(toRow))
  // Snapshot of the last-saved state — compared against `rows` to decide
  // whether there are unsaved changes, so the Save button only shows up once
  // the admin actually edits something (and hides again after saving).
  const [savedRows, setSavedRows] = useState<ScheduleRow[]>(() => initialSchedules.map(toRow))
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const isDirty = JSON.stringify(rows) !== JSON.stringify(savedRows)

  function updateRow(idx: number, patch: Partial<ScheduleRow>) {
    setRows((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)))
    setSuccess(false)
  }

  function addRow() {
    setRows((prev) => [...prev, { ...EMPTY_ROW }])
    setSuccess(false)
  }

  function removeRow(idx: number) {
    setRows((prev) => prev.filter((_, i) => i !== idx))
    setSuccess(false)
  }

  function handleSave() {
    setError(null)
    setSuccess(false)

    for (const row of rows) {
      if (!row.name.trim()) {
        setError("Each schedule needs a name.")
        return
      }
      if (!row.wholeDay && (!row.startTime || !row.endTime)) {
        setError(`"${row.name}" needs both a start and end time, or switch to Whole Day.`)
        return
      }
      for (const [label, val] of [["Adult", row.adultFee], ["Child", row.childFee], ["Senior/PWD", row.seniorFee]] as const) {
        const n = parseFloat(val)
        if (val === "" || isNaN(n) || n < 0) {
          setError(`"${row.name}": enter a valid ${label} fee (0 or more).`)
          return
        }
      }
    }

    const payload = rows.map((r) => ({
      name: r.name.trim(),
      dayType: r.dayType,
      startTime: r.wholeDay ? null : r.startTime,
      endTime: r.wholeDay ? null : r.endTime,
      adultFee: parseFloat(r.adultFee),
      childFee: parseFloat(r.childFee),
      seniorFee: parseFloat(r.seniorFee),
      isActive: r.isActive,
    }))

    startTransition(async () => {
      const result = await replaceFeeSchedulesAction(spotId, payload)
      if (!result.success) { toast.error(result.error);
        setError(result.error)
      } else {
        toast.success("Changes saved successfully.")
        setSuccess(true)
        setSavedRows(rows)
      }
    })
  }

  return (
    <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
      <div className="px-5 py-4 border-b border-stone-100 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50">
          <Ticket className="h-5 w-5 text-emerald-600" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-stone-900">Entrance Fee Schedule</h3>
          <p className="text-xs text-stone-500">Add one or more fee configurations — different rates for weekdays, weekends, night time, or holidays.</p>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="flex items-start gap-2 rounded-xl bg-emerald-50 border border-emerald-100 px-4 py-3">
          <Info className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
          <p className="text-xs text-emerald-700">
            The public spot page shows the lowest active Adult rate as &quot;Starting at&quot;, with the full schedule in a popup.
            Holiday rates are shown but must be manually toggled active/inactive around actual holidays.
          </p>
        </div>

        {rows.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-stone-200 px-6 py-8 text-center">
            <Ticket className="h-8 w-8 text-stone-300 mx-auto mb-2" />
            <p className="text-sm text-stone-500">No fee schedules yet.</p>
            <p className="text-xs text-stone-400 mt-1">The spot&apos;s legacy flat fee (Pricing &amp; Hours tab) is used until you add one.</p>
          </div>
        )}

        <div className="space-y-3">
          {rows.map((row, idx) => (
            <div key={idx} className="rounded-xl border border-stone-200 p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_180px_auto] gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">Schedule Name</label>
                  <Input
                    value={row.name}
                    onChange={(e) => updateRow(idx, { name: e.target.value })}
                    placeholder="e.g. Regular Rate"
                    className="h-8"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">Applies To</label>
                  <Select value={row.dayType} onValueChange={(v) => updateRow(idx, { dayType: v as FeeScheduleDayType })}>
                    <SelectTrigger className="h-8"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {FEE_SCHEDULE_DAY_TYPES.map((dt) => (
                        <SelectItem key={dt} value={dt}>{FEE_SCHEDULE_DAY_TYPE_LABELS[dt]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <button
                  type="button"
                  onClick={() => removeRow(idx)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:text-red-500 hover:bg-red-50 transition-colors justify-self-end"
                  aria-label="Remove schedule"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <label className="flex items-center gap-2 text-xs text-stone-600 h-8">
                  <input
                    type="checkbox"
                    checked={row.wholeDay}
                    onChange={(e) => updateRow(idx, { wholeDay: e.target.checked })}
                    className="h-4 w-4 rounded border-stone-300 text-emerald-600"
                  />
                  Whole day
                </label>
                {!row.wholeDay && (
                  <>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">Start</label>
                      <Input
                        type="time"
                        value={row.startTime}
                        onChange={(e) => updateRow(idx, { startTime: e.target.value })}
                        className="h-8 w-28"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">End</label>
                      <Input
                        type="time"
                        value={row.endTime}
                        onChange={(e) => updateRow(idx, { endTime: e.target.value })}
                        className="h-8 w-28"
                      />
                    </div>
                  </>
                )}
                <label className="flex items-center gap-2 text-xs text-stone-600 h-8 ml-auto">
                  <input
                    type="checkbox"
                    checked={row.isActive}
                    onChange={(e) => updateRow(idx, { isActive: e.target.checked })}
                    className="h-4 w-4 rounded border-stone-300 text-emerald-600"
                  />
                  Active
                </label>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">Adult (₱)</label>
                  <Input
                    type="number" min={0} step="any"
                    value={row.adultFee}
                    onChange={(e) => updateRow(idx, { adultFee: e.target.value })}
                    placeholder="0"
                    className="h-8"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">Child (₱)</label>
                  <Input
                    type="number" min={0} step="any"
                    value={row.childFee}
                    onChange={(e) => updateRow(idx, { childFee: e.target.value })}
                    placeholder="0"
                    className="h-8"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-stone-500 uppercase tracking-wide">Senior/PWD (₱)</label>
                  <Input
                    type="number" min={0} step="any"
                    value={row.seniorFee}
                    onChange={(e) => updateRow(idx, { seniorFee: e.target.value })}
                    placeholder="0"
                    className="h-8"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <Button type="button" variant="outline" size="sm" onClick={addRow} className="rounded-xl gap-2">
            <Plus className="h-4 w-4" />
            Add Fee Schedule
          </Button>
          {isDirty && (
            <Button
              type="button"
              size="sm"
              onClick={handleSave}
              disabled={isPending}
              className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white gap-2 ml-auto"
            >
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Fee Schedule
            </Button>
          )}
        </div>

        {error && (
          <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-3">{error}</p>
        )}
        {success && (
          <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-100 rounded-xl px-4 py-3">
            Fee schedule saved successfully.
          </p>
        )}
      </div>
    </div>
  )
}
