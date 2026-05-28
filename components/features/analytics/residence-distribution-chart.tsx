"use client"

import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts"
import { Globe } from "lucide-react"

interface ResidenceDistributionChartProps {
  data: { residence: string; headcount: number }[]
}

export function ResidenceDistributionChart({ data }: ResidenceDistributionChartProps) {
  if (data.length === 0 || data.every((d: { residence: string; headcount: number }) => !d.residence || d.residence === "Unknown")) {
    return (
      <div className="flex flex-col items-center justify-center h-48 text-stone-400">
        <Globe className="h-8 w-8 mb-2" />
        <p className="text-sm">No residence data yet</p>
      </div>
    )
  }

  const top = data
    .filter((d: { residence: string; headcount: number }) => d.residence && d.residence !== "Unknown")
    .slice(0, 8)
    .map((d: { residence: string; headcount: number }) => ({
      name: d.residence.length > 14 ? d.residence.slice(0, 12) + "…" : d.residence,
      headcount: d.headcount,
    }))

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={top} margin={{ top: 4, right: 8, left: 0, bottom: 40 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0efee" vertical={false} />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 10, fill: "#78716C" }}
          angle={-35}
          textAnchor="end"
          interval={0}
        />
        <YAxis tick={{ fontSize: 11, fill: "#78716C" }} allowDecimals={false} />
        <Tooltip
          contentStyle={{ borderRadius: "12px", border: "1px solid #E7E5E4", fontSize: 12 }}
        />
        <Bar dataKey="headcount" name="Visitors" fill="#0284C7" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
