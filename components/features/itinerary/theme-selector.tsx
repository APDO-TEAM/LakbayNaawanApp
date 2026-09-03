"use client"

import { cn } from "@/lib/utils"
import { Check } from "lucide-react"
import { THEMES, type ThemeValue } from "@/lib/constants/itinerary-themes"

// Re-exported for existing client-side consumers (itinerary-builder.tsx,
// generated-itinerary.tsx) — the data itself now lives in a non-"use client"
// module so server components (e.g. the public shareToken page) can read it
// too. See lib/constants/itinerary-themes.ts for why.
export { THEMES, type ThemeValue }

// The 4 themes shown in the 2×2 grid on the builder UI
const DISPLAYED_THEME_VALUES: ThemeValue[] = [
  "COMPLETE_CIRCUIT",
  "MOUNTAIN_ADVENTURE",
  "RELAXATION_WELLNESS",
  "NATURE_WATERFALLS",
]

interface ThemeSelectorProps {
  value: ThemeValue | null
  onChange: (v: ThemeValue) => void
}

export function ThemeSelector({ value, onChange }: ThemeSelectorProps) {
  const displayedThemes = THEMES.filter((t) =>
    (DISPLAYED_THEME_VALUES as string[]).includes(t.value)
  )

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {displayedThemes.map(({ value: v, label, desc, icon: Icon, bg, border, text, iconBg, color }) => {
        const selected = value === v
        return (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            className={cn(
              "relative flex items-start gap-4 rounded-2xl border-2 p-4 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-violet-500",
              selected
                ? `${bg} ${border} shadow-md`
                : "border-stone-200 bg-white hover:border-stone-300 hover:shadow-sm"
            )}
            aria-pressed={selected}
          >
            <div className={cn(
              "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors",
              selected ? iconBg : "bg-stone-100"
            )}>
              <Icon
                className="h-6 w-6"
                style={{ color: selected ? color : "#78716C" }}
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-2 flex-wrap mb-1">
                <p className={cn(
                  "font-bold text-sm leading-tight",
                  selected ? text : "text-stone-800"
                )}>
                  {label}
                </p>
                <span className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold bg-green-100 text-green-700 shrink-0">
                  Flexible Multi-Day
                </span>
              </div>
              <p className="text-xs text-stone-500 leading-snug">{desc}</p>
            </div>
            {selected && (
              <div
                className="absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full"
                style={{ backgroundColor: color }}
              >
                <Check className="h-3 w-3 text-white" />
              </div>
            )}
          </button>
        )
      })}
    </div>
  )
}
