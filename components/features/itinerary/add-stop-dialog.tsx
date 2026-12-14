"use client"

import { useEffect, useState } from "react"
import Image from "@/components/shared/safe-image"
import { Loader2, MapPin, Search } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { getAddableSpotsAction } from "@/app/(public)/itinerary/actions"

type AddableSpot = {
  id: string
  name: string
  shortDesc: string
  coverImage: string | null
  category: { name: string; color: string } | null
}

interface AddStopDialogProps {
  open: boolean
  dayNumber: number
  excludeSpotIds: string[]
  onClose: () => void
  onSelect: (spotId: string) => void
  /** Set when swapping out an existing stop ("Change Destination") instead of adding one. */
  replacing?: string
}

export function AddStopDialog({ open, dayNumber, excludeSpotIds, onClose, onSelect, replacing }: AddStopDialogProps) {
  const [spots, setSpots] = useState<AddableSpot[] | null>(null)
  const [search, setSearch] = useState("")

  // Reset to the loading state when the dialog opens, during render rather
  // than in the effect, so each open refetches the list.
  const [prevOpen, setPrevOpen] = useState(open)
  if (open !== prevOpen) {
    setPrevOpen(open)
    if (open) setSpots(null)
  }

  useEffect(() => {
    if (!open) return
    getAddableSpotsAction().then((result) => {
      if (result.success) setSpots(result.data)
    })
  }, [open])

  const excludeSet = new Set(excludeSpotIds)
  const filtered = (spots ?? []).filter(
    (s) => !excludeSet.has(s.id) && s.name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="sm:max-w-md max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>{replacing ? `Change Destination — Day ${dayNumber}` : `Add a Destination — Day ${dayNumber}`}</DialogTitle>
          {replacing && <p className="text-sm text-stone-500">Pick a place to visit instead of <span className="font-semibold text-stone-700">{replacing}</span>. Times and costs update automatically.</p>}
        </DialogHeader>

        <div className="relative shrink-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
          <Input
            placeholder="Search destinations…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 -mx-1 px-1">
          {spots === null ? (
            <div className="flex items-center justify-center py-10 text-stone-400">
              <Loader2 className="h-5 w-5 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-stone-400 text-center py-10">
              {search ? "No matching destinations." : "All published destinations are already in your itinerary."}
            </p>
          ) : (
            filtered.map((spot) => (
              <button
                key={spot.id}
                type="button"
                onClick={() => onSelect(spot.id)}
                className="w-full flex items-center gap-3 rounded-xl border border-stone-200 p-2.5 text-left hover:border-emerald-300 hover:bg-emerald-50/50 transition-colors"
              >
                <div className="relative h-12 w-12 shrink-0 rounded-lg overflow-hidden bg-stone-100">
                  {spot.coverImage ? (
                    <Image src={spot.coverImage} alt={spot.name} fill className="object-cover" sizes="48px" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <MapPin className="h-4 w-4 text-stone-300" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-stone-900 text-sm truncate">{spot.name}</p>
                  <p className="text-xs text-stone-500 line-clamp-1">{spot.shortDesc}</p>
                </div>
                {spot.category && (
                  <span
                    className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold text-white"
                    style={{ backgroundColor: spot.category.color }}
                  >
                    {spot.category.name}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
