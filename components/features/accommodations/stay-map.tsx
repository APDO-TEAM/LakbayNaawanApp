"use client"

import dynamic from "next/dynamic"
import { Loader2 } from "lucide-react"

export interface StayPin { slug: string; name: string; lat: number; lng: number; price: string | null }

const Inner = dynamic(() => import("./stay-map-inner"), {
  ssr: false,
  loading: () => <div className="flex h-full w-full items-center justify-center bg-emerald-50"><Loader2 className="h-5 w-5 animate-spin text-emerald-400" /></div>,
})

/** Map of every listed accommodation with its starting price (Stay page, Revision Report v2 §6.3). */
export function StayMap({ pins }: { pins: StayPin[] }) {
  return (
    <div className="h-full w-full overflow-hidden rounded-2xl border border-emerald-100" role="region" aria-label="Map of accommodations">
      <Inner pins={pins} />
    </div>
  )
}
