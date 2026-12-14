"use client"

// Small shared toggle-button picker used across the register form's
// type-specific sections (amenities, activities, dietary tags, recommended
// meals) — the Admin forms re-implement this same button pattern inline in
// each form rather than factoring it out, so this extracts it once here
// instead of repeating it four times in one file.

interface ChipOption {
  id: string
  name: string
}

interface ChipMultiSelectProps {
  options: ChipOption[]
  selectedIds: string[]
  onToggle: (id: string) => void
  emptyLabel?: string
  selectedClassName?: string
}

export function ChipMultiSelect({
  options,
  selectedIds,
  onToggle,
  emptyLabel = "None set up yet.",
  selectedClassName = "border-emerald-500 bg-emerald-50 text-emerald-700",
}: ChipMultiSelectProps) {
  if (options.length === 0) {
    return <p className="text-sm text-stone-400">{emptyLabel}</p>
  }

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => {
        const selected = selectedIds.includes(option.id)
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onToggle(option.id)}
            className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
              selected ? selectedClassName : "border-stone-200 bg-white text-stone-600 hover:border-stone-300"
            }`}
          >
            {option.name}
          </button>
        )
      })}
    </div>
  )
}
