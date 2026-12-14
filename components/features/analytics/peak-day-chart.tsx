"use client"

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from "recharts"
import { CalendarDays } from "lucide-react"

interface PeakDayData {
  day: string
  visits: number
  headcount: number
  isWeekend: boolean
}

interface PeakDayChartProps {
  data: PeakDayData[]
}

export function PeakDayChart({ data }: PeakDayChartProps) {
  const hasData = data.some((d: PeakDayData) => d.visits > 0)

  if (!hasData) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-stone-400">
        <CalendarDays className="h-8 w-8 mb-2 opacity-40" />
        <p className="text-sm">No daily data yet</p>
      </div>
    )
  }

  const totalWeekend = data.filter((d: PeakDayData) => d.isWeekend).reduce((s: number, d: PeakDayData) => s + d.visits, 0)
  const totalWeekday = data.filter((d: PeakDayData) => !d.isWeekend).reduce((s: number, d: PeakDayData) => s + d.visits, 0)
  const total = totalWeekend + totalWeekday || 1
  const weekendPct = Math.round((totalWeekend / total) * 100)

  return (
    <div className="space-y-4">
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0efee" vertical={false} />
          <XAxis dataKey="day" tick={{ fontSize: 11, fill: "#78716C" }} />
          <YAxis tick={{ fontSize: 10, fill: "#78716C" }} allowDecimals={false} width={28} />
          <Tooltip
            formatter={(v) => [v, "Visitor Groups"]}
            contentStyle={{ borderRadius: "10px", border: "1px solid #E7E5E4", fontSize: 12 }}
          />
          <Bar dataKey="visits" name="Groups" radius={[3, 3, 0, 0]}>
            {data.map((entry: PeakDayData) => (
              <Cell key={entry.day} fill={entry.isWeekend ? "#0284C7" : "#059669"} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <div className="flex gap-4 text-xs text-stone-500 justify-center">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-600 inline-block" />
          Weekend ({weekendPct}%)
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600 inline-block" />
          Weekday ({100 - weekendPct}%)
        </span>
      </div>
    </div>
  )
}
