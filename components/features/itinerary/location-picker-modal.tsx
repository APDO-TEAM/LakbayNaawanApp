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
  onConfirm: (label: string) => void
  initialLat?: number
  initialLng?: number
}

export function LocationPickerModal({
  open,
  onClose,
  onConfirm,
  initialLat,
  initialLng,
}: LocationPickerModalProps) {
  const [picked, setPicked] = useState<{ lat: number; lng: number; label: string } | null>(null)

  function handlePick(lat: number, lng: number, label: string) {
    setPicked({ lat, lng, label })
  }

  function handleConfirm() {
    if (!picked) return
    onConfirm(picked.label)
    onClose()
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose() }}>
      <DialogContent className="max-w-lg w-full p-0 overflow-hidden">
        <DialogHeader className="px-5 pt-5 pb-3">
          <DialogTitle className="flex items-center gap-2 text-base">
            <MapPin className="h-4 w-4 text-emerald-600" />
            Pin Your Starting Location
          </DialogTitle>
        </DialogHeader>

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
