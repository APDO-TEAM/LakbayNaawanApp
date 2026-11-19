"use client"

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts"
import { TrendingUp } from "lucide-react"

interface VisitorTrendChartProps {
  data: { month: string; visitors: number; headcount: number }[]
}

export function VisitorTrendChart({ data }: VisitorTrendChartProps) {
  if (data.length === 0 || data.every((d) => d.visitors === 0)) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-stone-400">
        <TrendingUp className="h-8 w-8 mb-2" />
        <p className="text-sm">No visitor data yet</p>
      </div>
    )
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0efee" />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#78716C" }} />
        <YAxis tick={{ fontSize: 11, fill: "#78716C" }} allowDecimals={false} />
        <Tooltip
          contentStyle={{ borderRadius: "12px", border: "1px solid #E7E5E4", fontSize: 12 }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Line
          type="monotone"
          dataKey="visitors"
          name="Check-ins"
          stroke="#059669"
          strokeWidth={2}
          dot={{ r: 3, fill: "#059669" }}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="headcount"
          name="Visitors"
          stroke="#0284C7"
          strokeWidth={2}
          dot={{ r: 3, fill: "#0284C7" }}
          activeDot={{ r: 5 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
