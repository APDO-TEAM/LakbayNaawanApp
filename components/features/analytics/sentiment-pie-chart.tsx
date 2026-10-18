"use client"

import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from "recharts"
import { MessageSquare } from "lucide-react"

interface SentimentPieChartProps {
  positive: number
  neutral: number
  negative: number
}

const COLORS = { POSITIVE: "#059669", NEUTRAL: "#D97706", NEGATIVE: "#DC2626" }

export function SentimentPieChart({ positive, neutral, negative }: SentimentPieChartProps) {
  const total = positive + neutral + negative

  if (total === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-stone-400">
        <MessageSquare className="h-8 w-8 mb-2" />
        <p className="text-sm">No feedback data yet</p>
      </div>
    )
  }

  const data = [
    { name: "Positive", value: positive, color: COLORS.POSITIVE },
    { name: "Neutral", value: neutral, color: COLORS.NEUTRAL },
    { name: "Negative", value: negative, color: COLORS.NEGATIVE },
  ].filter((d: { name: string; value: number; color: string }) => d.value > 0)

  return (
    <div className="relative">
    {/* Total in the middle of the donut, like the concept */}
    <div className="pointer-events-none absolute inset-x-0 top-[78px] text-center">
      <p className="text-3xl font-bold text-stone-900 leading-none">{total}</p>
      <p className="text-xs text-stone-500">Total</p>
    </div>
    <ResponsiveContainer width="100%" height={220}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={62}
          outerRadius={92}
          paddingAngle={3}
          dataKey="value"
        >
          {data.map((entry: { name: string; value: number; color: string }, idx: number) => (
            <Cell key={idx} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip
          formatter={(v: unknown) => { const n = Number(v); return [`${n} (${Math.round((n / total) * 100)}%)`, ""] }}
          contentStyle={{ borderRadius: "12px", border: "1px solid #E7E5E4", fontSize: 12 }}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} formatter={(v: string, e) => `${v} (${(e.payload as { value?: number } | undefined)?.value ?? 0})`} />
      </PieChart>
    </ResponsiveContainer>
    </div>
  )
}
