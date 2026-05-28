"use client"

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts"
import { MapPin } from "lucide-react"

interface DestinationBarChartProps {
  data: { name: string; visitCount: number; categoryColor: string }[]
}

export function DestinationBarChart({ data }: DestinationBarChartProps) {
  if (data.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-stone-400">
        <MapPin className="h-8 w-8 mb-2" />
        <p className="text-sm">No destination data yet</p>
      </div>
    )
  }

  const chartData = data.map((d: { name: string; visitCount: number; categoryColor: string }) => ({
    name: d.name.length > 16 ? d.name.slice(0, 14) + "…" : d.name,
    fullName: d.name,
    visits: d.visitCount,
    color: d.categoryColor,
  }))

  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={chartData} layout="vertical" margin={{ top: 4, right: 24, left: 0, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0efee" horizontal={false} />
        <XAxis type="number" tick={{ fontSize: 11, fill: "#78716C" }} allowDecimals={false} />
        <YAxis type="category" dataKey="name" tick={{ fontSize: 11, fill: "#78716C" }} width={110} />
        <Tooltip
          formatter={(_v: unknown, _n, props) => [props.payload.visits, props.payload.fullName]}
          contentStyle={{ borderRadius: "12px", border: "1px solid #E7E5E4", fontSize: 12 }}
          labelFormatter={() => ""}
        />
        <Bar dataKey="visits" name="Visits" radius={[0, 4, 4, 0]}>
          {chartData.map((entry: { name: string; fullName: string; visits: number; color: string }, idx: number) => (
            <Cell key={idx} fill={entry.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
