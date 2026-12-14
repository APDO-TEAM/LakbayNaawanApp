"use client"

import {
  ResponsiveContainer, PieChart, Pie, Cell, Tooltip,
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
} from "recharts"
import { Users, Globe, MapPin } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface DemographicSummaryCardProps {
  totalHeadcount: number
  maleCount: number
  femaleCount: number
  localHeadcount: number
  domesticHeadcount: number
  foreignHeadcount: number
  topResidences: { residence: string; headcount: number }[]
}

const GENDER_COLORS = ["#0284C7", "#EC4899"]
const ORIGIN_COLORS = ["#059669", "#0284C7", "#D97706"]

export function DemographicSummaryCard({
  totalHeadcount,
  maleCount,
  femaleCount,
  localHeadcount,
  domesticHeadcount,
  foreignHeadcount,
  topResidences,
}: DemographicSummaryCardProps) {
  if (totalHeadcount === 0) {
    return (
      <Card className="rounded-2xl border-stone-200">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-semibold text-stone-900">Visitor Demographics</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center h-40 text-stone-400">
            <Users className="h-8 w-8 mb-2 opacity-40" />
            <p className="text-sm">No visitor data yet</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  const genderData = [
    { name: "Male", value: maleCount },
    { name: "Female", value: femaleCount },
  ].filter((d: { name: string; value: number }) => d.value > 0)

  const originData = [
    { name: "Local", value: localHeadcount },
    { name: "Domestic", value: domesticHeadcount },
    { name: "Foreign", value: foreignHeadcount },
  ].filter((d: { name: string; value: number }) => d.value > 0)

  const residenceData = topResidences
    .filter((r: { residence: string; headcount: number }) => r.residence && r.residence !== "Unknown")
    .slice(0, 6)
    .map((r: { residence: string; headcount: number }) => ({
      name: r.residence.length > 14 ? r.residence.slice(0, 12) + "…" : r.residence,
      headcount: r.headcount,
    }))

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      {/* Gender breakdown */}
      <Card className="rounded-2xl border-stone-200">
        <CardHeader className="pb-1">
          <CardTitle className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
            <Users className="h-4 w-4 text-sky-600" />
            Gender Breakdown
          </CardTitle>
        </CardHeader>
        <CardContent>
          {genderData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie
                    data={genderData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {genderData.map((_: { name: string; value: number }, i: number) => (
                      <Cell key={i} fill={GENDER_COLORS[i % GENDER_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => [typeof v === "number" ? v.toLocaleString() : v, "Visitors"]}
                    contentStyle={{ borderRadius: "10px", fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex justify-center gap-4 mt-1">
                {genderData.map((d: { name: string; value: number }, i: number) => (
                  <div key={d.name} className="flex items-center gap-1.5 text-xs text-stone-600">
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: GENDER_COLORS[i] }} />
                    {d.name}: <span className="font-semibold">{d.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-40 flex items-center justify-center text-stone-400 text-xs">No gender data</div>
          )}
        </CardContent>
      </Card>

      {/* Origin type */}
      <Card className="rounded-2xl border-stone-200">
        <CardHeader className="pb-1">
          <CardTitle className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
            <Globe className="h-4 w-4 text-emerald-600" />
            Visitor Origin
          </CardTitle>
        </CardHeader>
        <CardContent>
          {originData.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie
                    data={originData}
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={70}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {originData.map((_: { name: string; value: number }, i: number) => (
                      <Cell key={i} fill={ORIGIN_COLORS[i % ORIGIN_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(v) => [typeof v === "number" ? v.toLocaleString() : v, "Visitors"]}
                    contentStyle={{ borderRadius: "10px", fontSize: 12 }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap justify-center gap-3 mt-1">
                {originData.map((d: { name: string; value: number }, i: number) => (
                  <div key={d.name} className="flex items-center gap-1.5 text-xs text-stone-600">
                    <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: ORIGIN_COLORS[i] }} />
                    {d.name}: <span className="font-semibold">{d.value.toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="h-40 flex items-center justify-center text-stone-400 text-xs">No origin data</div>
          )}
        </CardContent>
      </Card>

      {/* Top residences */}
      <Card className="rounded-2xl border-stone-200">
        <CardHeader className="pb-1">
          <CardTitle className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-violet-600" />
            Top Origins
          </CardTitle>
        </CardHeader>
        <CardContent>
          {residenceData.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={residenceData} layout="vertical" margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f0efee" />
                <XAxis type="number" tick={{ fontSize: 10, fill: "#78716C" }} allowDecimals={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10, fill: "#78716C" }} width={68} />
                <Tooltip
                  formatter={(v) => [typeof v === "number" ? v.toLocaleString() : v, "Visitors"]}
                  contentStyle={{ borderRadius: "10px", fontSize: 12 }}
                />
                <Bar dataKey="headcount" name="Visitors" fill="#7C3AED" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-40 flex items-center justify-center text-stone-400 text-xs">No residence data</div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
