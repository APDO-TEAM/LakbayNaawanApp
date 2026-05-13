"use client"

import { cn } from "@/lib/utils"
import {
  Route,
  Leaf,
  Mountain,
  Waves,
  UtensilsCrossed,
  Users,
  Banknote,
} from "lucide-react"


export const THEMES = [
  {
    value: "COMPLETE_CIRCUIT",
    label: "Complete Tourism Circuit",
    desc: "Follow the official Naawan Tourism Circuit in sequence.",
    icon: Route,
    color: "#059669",
    bg: "bg-emerald-50",
    border: "border-emerald-300",
    text: "text-emerald-700",
  },
  {
    value: "NATURE_WATERFALLS",
    label: "Nature & Waterfalls",
    desc: "Beaches, springs, and lush natural landscapes.",
    icon: Leaf,
    color: "#16A34A",
    bg: "bg-green-50",
    border: "border-green-300",
    text: "text-green-700",
  },
  {
    value: "MOUNTAIN_ADVENTURE",
    label: "Mountain Adventure",
    desc: "Trails, viewpoints, and outdoor challenges.",
    icon: Mountain,
    color: "#0284C7",
    bg: "bg-sky-50",
    border: "border-sky-300",
    text: "text-sky-700",
  },
  {
    value: "RELAXATION_WELLNESS",
    label: "Relaxation & Wellness",
    desc: "Beaches and scenic spots for rest and rejuvenation.",
    icon: Waves,
    color: "#7C3AED",
    bg: "bg-violet-50",
    border: "border-violet-300",
    text: "text-violet-700",
  },
  {
    value: "FOOD_LOCAL",
    label: "Food & Local Culture",
    desc: "Local cuisine, cultural centers, and heritage landmarks.",
    icon: UtensilsCrossed,
    color: "#D97706",
    bg: "bg-amber-50",
    border: "border-amber-300",
    text: "text-amber-700",
  },
  {
    value: "FAMILY_FRIENDLY",
    label: "Family Friendly",
    desc: "Safe and accessible spots suitable for all ages.",
    icon: Users,
    color: "#EA580C",
    bg: "bg-orange-50",
    border: "border-orange-300",
    text: "text-orange-700",
  },
  {
    value: "BUDGET_FRIENDLY",
    label: "Budget Friendly",
    desc: "Low-cost or free destinations to maximize your budget.",
    icon: Banknote,
    color: "#0891B2",
    bg: "bg-cyan-50",
    border: "border-cyan-300",
    text: "text-cyan-700",
  },
] as const

export type ThemeValue = (typeof THEMES)[number]["value"]

interface ThemeSelectorProps {
  value: ThemeValue | null
  onChange: (v: ThemeValue) => void
}

export function ThemeSelector({ value, onChange }: ThemeSelectorProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
      {THEMES.map(({ value: v, label, desc, icon: Icon, bg, border, text, color }) => {
        const selected = value === v
        return (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            className={cn(
              "flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition-all duration-150",
              selected
                ? `${bg} ${border} shadow-sm`
                : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50"
            )}
            aria-pressed={selected}
          >
            <div
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: selected ? color + "22" : "#F5F5F4",
              }}
            >
              <Icon
                className="h-5 w-5"
                style={{ color: selected ? color : "#78716C" }}
              />
            </div>
            <div className="min-w-0">
              <p
                className={cn(
                  "text-sm font-semibold leading-tight",
                  selected ? text : "text-stone-800"
                )}
              >
                {label}
              </p>
              <p className="text-xs text-stone-500 mt-0.5 leading-snug">{desc}</p>
            </div>
          </button>
        )
      })}
    </div>
  )
}
