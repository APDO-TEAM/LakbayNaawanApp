"use client"

import { useState } from "react"
import dynamic from "next/dynamic"
import { Loader2, MapPin } from "lucide-react"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { NAAWAN_PRESET_LOCATIONS, getBarangayAt } from "@/lib/utils/geo"
import type { ResolvedLocation } from "./location-picker-map"

const LocationPickerMap = dynamic(() => import("./location-picker-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[380px] w-full items-center justify-center bg-stone-100 rounded-xl">
      <Loader2 className="h-6 w-6 animate-spin text-stone-400" />
    </div>
  ),
})

interface LocationPickerModalProps {
  open: boolean
  onClose: () => void
  /** `resolved` is only omitted if reverse-geocoding genuinely failed — see location-picker-map.tsx. */
  onConfirm: (label: string, lat: number, lng: number, resolved?: ResolvedLocation) => void
  initialLat?: number
  initialLng?: number
  /** Dialog heading; the itinerary uses the default. */
  title?: string
}

export function LocationPickerModal({
  open,
  onClose,
  onConfirm,
  initialLat,
  initialLng,
  title = "Pin Your Starting Location",
}: LocationPickerModalProps) {
  const [picked, setPicked] = useState<{ lat: number; lng: number; label: string; resolved?: ResolvedLocation } | null>(null)

  function handlePick(lat: number, lng: number, label: string, resolved?: ResolvedLocation) {
    setPicked({ lat, lng, label, resolved })
  }

  function handleConfirm() {
    if (!picked) return
    onConfirm(picked.label, picked.lat, picked.lng, picked.resolved)
    onClose()
  }

  function handlePreset(presetId: string) {
    const preset = NAAWAN_PRESET_LOCATIONS.find((p) => p.id === presetId)
    if (!preset) return
    const barangay = getBarangayAt(preset.lat, preset.lng)
    const address = [preset.label, barangay ? `Brgy. ${barangay}` : null, "Naawan, Misamis Oriental"]
      .filter(Boolean)
      .join(", ")
    setPicked({
      lat: preset.lat,
      lng: preset.lng,
      label: preset.label,
      resolved: { street: preset.label, barangay, address },
    })
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-w-lg w-full p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="flex items-center gap-2 text-base">
            <MapPin className="h-4 w-4 text-emerald-600" />
            {title}
          </DialogTitle>
        </DialogHeader>

        <div className="px-5 pb-3 flex flex-wrap gap-2">
          {NAAWAN_PRESET_LOCATIONS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handlePreset(preset.id)}
              className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-600 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 transition-colors"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="px-5">
          <LocationPickerMap
            initialLat={initialLat}
            initialLng={initialLng}
            onPick={handlePick}
          />
        </div>

        {picked && (
          <div className="mx-5 mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2">
            <MapPin className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
            <span className="text-sm text-emerald-800 font-medium truncate">{picked.label}</span>
          </div>
        )}

        <div className="flex gap-3 px-5 py-4">
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="flex-1 bg-emerald-600 hover:bg-emerald-700"
            disabled={!picked}
            onClick={handleConfirm}
          >
            Use This Location
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
