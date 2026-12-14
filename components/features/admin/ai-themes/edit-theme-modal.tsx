"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Pencil, Search, Loader2, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import type { ItineraryTheme } from "@prisma/client"
import type { ThemeAssignableSpot } from "@/lib/services/itinerary-themes.service"
import { updateThemeAssignmentsAction } from "@/app/admin/(protected)/ai-themes/actions"
import { toast } from "@/components/shared/toast"

interface EditThemeModalProps {
  themeValue: ItineraryTheme
  themeLabel: string
  spots: ThemeAssignableSpot[]
}

export function EditThemeModal({ themeValue, themeLabel, spots }: EditThemeModalProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(spots.filter((s) => s.themes.includes(themeValue)).map((s) => s.id))
  )
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  function handleOpenChange(next: boolean) {
    if (next) {
      setSelected(new Set(spots.filter((s) => s.themes.includes(themeValue)).map((s) => s.id)))
      setSearch("")
      setError(null)
    }
    setOpen(next)
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return spots
    return spots.filter(
      (s) => s.name.toLowerCase().includes(q) || (s.barangay ?? "").toLowerCase().includes(q)
    )
  }, [spots, search])

  function handleSave() {
    setError(null)
    startTransition(async () => {
      const result = await updateThemeAssignmentsAction(themeValue, [...selected])
      if (!result.success) { toast.error(result.error);
        setError(result.error)
        return
      }
      toast.success("Changes saved successfully.")
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <>
      <Button variant="outline" size="sm" className="gap-1.5" onClick={() => handleOpenChange(true)}>
        <Pencil className="h-3.5 w-3.5" />
        Edit
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-md p-0 overflow-hidden max-h-[85vh] flex flex-col">
          <DialogHeader className="px-5 pt-5 pb-3 border-b border-stone-100 shrink-0">
            <DialogTitle>Edit {themeLabel}</DialogTitle>
            <p className="text-xs text-stone-500 pt-1">Select destinations that should be recommended for this theme.</p>
          </DialogHeader>

          <div className="px-5 pt-3 shrink-0">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
              <Input
                placeholder="Search destinations…"
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-3 space-y-1.5">
            {filtered.length === 0 && (
              <p className="text-sm text-stone-400 text-center py-6">No destinations match your search.</p>
            )}
            {filtered.map((spot) => {
              const checked = selected.has(spot.id)
              return (
                <label
                  key={spot.id}
                  className="flex items-center gap-3 rounded-xl border border-stone-200 px-3 py-2.5 cursor-pointer hover:bg-stone-50 transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggle(spot.id)}
                    className="h-4 w-4 rounded border-stone-300 text-emerald-600"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-stone-900 truncate">{spot.name}</p>
                    {spot.barangay && <p className="text-xs text-stone-400 truncate">{spot.barangay}, Naawan</p>}
                  </div>
                  {spot.categoryName && (
                    <span className="text-[11px] font-medium rounded-full px-2 py-0.5 bg-stone-100 text-stone-500 shrink-0">
                      {spot.categoryName}
                    </span>
                  )}
                </label>
              )
            })}
          </div>

          <div className="px-5 py-3 border-t border-stone-100 shrink-0 space-y-3">
            <div className="flex items-center gap-2 text-xs text-stone-500">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
              {selected.size} destination{selected.size !== 1 ? "s" : ""} selected
              <span className="text-stone-400">· A destination can be included in multiple themes.</span>
            </div>
            {error && <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">{error}</p>}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setOpen(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button
                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={handleSave}
                disabled={isPending}
              >
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save Changes"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
