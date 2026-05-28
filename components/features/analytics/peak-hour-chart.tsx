"use client"

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from "recharts"
import { Clock } from "lucide-react"

interface PeakHourData {
  hour: number
  label: string
  visits: number
  headcount: number
}

interface PeakHourChartProps {
  data: PeakHourData[]
}

export function PeakHourChart({ data }: PeakHourChartProps) {
  const hasData = data.some((d: PeakHourData) => d.visits > 0)
  const maxVisits = Math.max(...data.map((d: PeakHourData) => d.visits), 1)

  if (!hasData) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-stone-400">
        <Clock className="h-8 w-8 mb-2 opacity-40" />
        <p className="text-sm">No hourly data yet</p>
      </div>
    )
  }

  // Show only 6AM–9PM range for cleaner chart
  const displayData = data.filter((d: PeakHourData) => d.hour >= 6 && d.hour <= 21)

  return (
    <ResponsiveContainer width="100%" height={200}>
      <BarChart data={displayData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0efee" vertical={false} />
        <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#78716C" }} interval={1} />
        <YAxis tick={{ fontSize: 10, fill: "#78716C" }} allowDecimals={false} width={28} />
        <Tooltip
          formatter={(v) => [v, "Visitor Groups"]}
          labelFormatter={(l) => `${l}`}
          contentStyle={{ borderRadius: "10px", border: "1px solid #E7E5E4", fontSize: 12 }}
        />
        <Bar dataKey="visits" name="Groups" radius={[3, 3, 0, 0]}>
          {displayData.map((entry: PeakHourData) => (
            <Cell
              key={entry.hour}
              fill={entry.visits / maxVisits > 0.6 ? "#059669" : entry.visits / maxVisits > 0.3 ? "#34D399" : "#A7F3D0"}
            />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
