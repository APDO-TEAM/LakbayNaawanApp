"use client"

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts"
import { Wallet } from "lucide-react"

interface BudgetStatusChartProps {
  data: { status: string; count: number }[]
}

const STATUS_COLORS: Record<string, string> = {
  WITHIN_BUDGET: "#059669",
  NEAR_LIMIT: "#D97706",
  OVER_BUDGET: "#DC2626",
}

const STATUS_LABELS: Record<string, string> = {
  WITHIN_BUDGET: "Within Budget",
  NEAR_LIMIT: "Near Limit",
  OVER_BUDGET: "Over Budget",
}

export function BudgetStatusChart({ data }: BudgetStatusChartProps) {
  const total = data.reduce((sum: number, d: { status: string; count: number }) => sum + d.count, 0)

  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-stone-400">
        <Wallet className="h-8 w-8 mb-2" />
        <p className="text-sm">No itinerary data yet</p>
      </div>
    )
  }

  const chartData = data.map((d: { status: string; count: number }) => ({
    name: STATUS_LABELS[d.status] ?? d.status,
    value: d.count,
    color: STATUS_COLORS[d.status] ?? "#6B7280",
  }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie
          data={chartData}
          cx="50%"
          cy="50%"
          innerRadius={55}
          outerRadius={85}
          paddingAngle={3}
          dataKey="value"
        >
          {chartData.map((entry: { name: string; value: number; color: string }, idx: number) => (
            <Cell key={idx} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          formatter={(v: unknown) => { const n = Number(v); return [`${n} (${Math.round((n / total) * 100)}%)`, ""] }}
          contentStyle={{ borderRadius: "12px", border: "1px solid #E7E5E4", fontSize: 12 }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  )
}
