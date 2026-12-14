"use client"

import dynamic from "next/dynamic"
import { Loader2 } from "lucide-react"

const SinglePinMap = dynamic(() => import("./single-pin-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-stone-100"><Loader2 className="h-5 w-5 animate-spin text-stone-400" /></div>
  ),
})

/** Small, non-interactive map of where the place is (Revision Report §18.7). */
export function LocationMapPreview({ lat, lng, label }: { lat: number; lng: number; label: string }) {
  return (
    <div className="isolate h-40 w-full overflow-hidden rounded-xl border border-stone-100" role="img" aria-label={`Map showing ${label}`}>
      <SinglePinMap lat={lat} lng={lng} />
    </div>
  )
}
