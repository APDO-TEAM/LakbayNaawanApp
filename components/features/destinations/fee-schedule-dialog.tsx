"use client"

import { useState } from "react"
import { Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { FEE_SCHEDULE_DAY_TYPE_LABELS } from "@/lib/validations/fee-schedule.schema"
import { formatCurrency } from "@/lib/utils/format"
import type { FeeScheduleDayType } from "@prisma/client"

interface FeeScheduleDialogProps {
  schedules: {
    id: string
    name: string
    dayType: FeeScheduleDayType
    startTime: string | null
    endTime: string | null
    adultFee: number
    childFee: number
    seniorFee: number
  }[]
}

function formatTime12h(t: string): string {
  const [h, m] = t.split(":").map(Number)
  const suffix = h >= 12 ? "PM" : "AM"
  const h12 = h % 12 || 12
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`
}

export function FeeScheduleDialog({ schedules }: FeeScheduleDialogProps) {
  const [open, setOpen] = useState(false)

  if (schedules.length === 0) return null

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="rounded-xl w-full">
          View Complete Fee Schedule
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Entrance Fee Schedule</DialogTitle>
        </DialogHeader>

        <div className="space-y-3">
          {schedules.map((s) => (
            <div key={s.id} className="rounded-xl border border-stone-200 p-3">
              <div className="flex items-center justify-between mb-1.5">
                <p className="text-sm font-semibold text-stone-900">{s.name}</p>
                <span className="text-[11px] font-medium text-stone-500 bg-stone-100 rounded-full px-2 py-0.5">
                  {FEE_SCHEDULE_DAY_TYPE_LABELS[s.dayType]}
                </span>
              </div>
              <p className="text-xs text-stone-400 mb-2">
                {s.startTime && s.endTime ? `${formatTime12h(s.startTime)} – ${formatTime12h(s.endTime)}` : "Whole Day"}
              </p>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-stone-50 px-2 py-1.5 text-center">
                  <p className="text-stone-400">Adult</p>
                  <p className="font-semibold text-stone-900">{s.adultFee === 0 ? "Free" : formatCurrency(s.adultFee)}</p>
                </div>
                <div className="rounded-lg bg-stone-50 px-2 py-1.5 text-center">
                  <p className="text-stone-400">Child</p>
                  <p className="font-semibold text-stone-900">{s.childFee === 0 ? "Free" : formatCurrency(s.childFee)}</p>
                </div>
                <div className="rounded-lg bg-stone-50 px-2 py-1.5 text-center">
                  <p className="text-stone-400">Senior/PWD</p>
                  <p className="font-semibold text-stone-900">{s.seniorFee === 0 ? "Free" : formatCurrency(s.seniorFee)}</p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-2 rounded-xl bg-sky-50 border border-sky-100 px-3 py-2.5">
          <Info className="h-3.5 w-3.5 text-sky-600 shrink-0 mt-0.5" />
          <p className="text-xs text-sky-700">
            Rates may change without prior notice. Please check with the tourist spot for the applicable rate on your visit date.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  )
}
