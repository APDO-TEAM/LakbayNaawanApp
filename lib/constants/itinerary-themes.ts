// Plain data — intentionally NOT in a "use client" module. Next.js replaces a
// "use client" file's exports with client-reference proxies when a Server
// Component imports from it, which breaks plain data (arrays/objects), not
// just component exports. THEMES needs to be readable from both client UI
// (theme-selector.tsx, which re-exports it) and server pages (e.g. the public
// shareToken itinerary page), so the data itself lives here instead.
import { Route, Leaf, Mountain, Waves, UtensilsCrossed, Users, Banknote } from "lucide-react"

export const THEMES = [
  {
    value: "COMPLETE_CIRCUIT",
    label: "Complete Tourism Circuit",
    desc: "A complete tour of Naawan's highlights, chosen by the Tourism Office.",
    icon: Route,
    color: "#059669",
    bg: "bg-emerald-50",
    border: "border-emerald-400",
    text: "text-emerald-700",
    iconBg: "bg-emerald-100",
  },
  {
    value: "NATURE_WATERFALLS",
    label: "Nature & Waterfalls",
    desc: "Beaches, springs, and lush natural landscapes.",
    icon: Leaf,
    color: "#16A34A",
    bg: "bg-green-50",
    border: "border-green-400",
    text: "text-green-700",
    iconBg: "bg-green-100",
  },
  {
    value: "MOUNTAIN_ADVENTURE",
    label: "Mountain Adventure",
    desc: "Trails, viewpoints, and outdoor challenges.",
    icon: Mountain,
    color: "#0284C7",
    bg: "bg-sky-50",
    border: "border-sky-400",
    text: "text-sky-700",
    iconBg: "bg-sky-100",
  },
  {
    value: "RELAXATION_WELLNESS",
    label: "Relaxation & Wellness",
    desc: "Beaches and scenic spots for rest and rejuvenation.",
    icon: Waves,
    color: "#7C3AED",
    bg: "bg-violet-50",
    border: "border-violet-400",
    text: "text-violet-700",
    iconBg: "bg-violet-100",
  },
  {
    value: "FOOD_LOCAL",
    label: "Food & Local Culture",
    desc: "Local cuisine, cultural centers, and heritage landmarks.",
    icon: UtensilsCrossed,
    color: "#D97706",
    bg: "bg-amber-50",
    border: "border-amber-400",
    text: "text-amber-700",
    iconBg: "bg-amber-100",
  },
  {
    value: "FAMILY_FRIENDLY",
    label: "Family Friendly",
    desc: "Safe and accessible spots suitable for all ages.",
    icon: Users,
    color: "#EA580C",
    bg: "bg-orange-50",
    border: "border-orange-400",
    text: "text-orange-700",
    iconBg: "bg-orange-100",
  },
  {
    value: "BUDGET_FRIENDLY",
    label: "Budget Friendly",
    desc: "Low-cost or free destinations to maximize your budget.",
    icon: Banknote,
    color: "#0891B2",
    bg: "bg-cyan-50",
    border: "border-cyan-400",
    text: "text-cyan-700",
    iconBg: "bg-cyan-100",
  },
] as const

export type ThemeValue = (typeof THEMES)[number]["value"]

// The 4 themes tourists can actually pick in the itinerary builder's 2×2
// grid, and the ones admins tag tourist spots with — the other 3 enum values
// exist for the generator's internal use (e.g. BUDGET_FRIENDLY sorting) but
// aren't user-facing.
export const DISPLAYED_THEME_VALUES: ThemeValue[] = [
  "COMPLETE_CIRCUIT",
  "MOUNTAIN_ADVENTURE",
  "RELAXATION_WELLNESS",
  "NATURE_WATERFALLS",
]
