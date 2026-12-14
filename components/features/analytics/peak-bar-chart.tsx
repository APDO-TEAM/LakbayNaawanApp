"use client"

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from "recharts"

/** Visitors per day or per month; the tallest bar (the peak) is highlighted (#167). */
export function PeakBarChart({ data, name }: { data: { label: string; visitors: number }[]; name: string }) {
  const max = Math.max(...data.map((d) => d.visitors), 0)
  return (
    <div role="img" aria-label={name} className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0efee" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#78716C" }} interval="preserveStartEnd" minTickGap={18} />
          <YAxis tick={{ fontSize: 10, fill: "#78716C" }} allowDecimals={false} width={32} />
          <Tooltip cursor={{ fill: "#f5f5f4" }} formatter={(v) => [`${v} visitor${v === 1 ? "" : "s"}`, ""]} separator="" contentStyle={{ borderRadius: 12, border: "1px solid #e7e5e4", fontSize: 12 }} />
          <Bar dataKey="visitors" radius={[4, 4, 0, 0]} maxBarSize={36}>
            {data.map((d) => <Cell key={d.label} fill={max > 0 && d.visitors === max ? "#047857" : "#6ee7b7"} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
