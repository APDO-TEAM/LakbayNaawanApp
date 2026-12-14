"use client"

import { QrCode, ClipboardList } from "lucide-react"

interface QRSourceCardProps {
  qrCount: number
  manualCount: number
  qrHeadcount: number
  manualHeadcount: number
}

export function QRSourceCard({ qrCount, manualCount, qrHeadcount, manualHeadcount }: QRSourceCardProps) {
  const total = qrCount + manualCount || 1
  const qrPct = Math.round((qrCount / total) * 100)
  // No visits yet: both 0%, not "Manual 100%"
  const manualPct = qrCount + manualCount ? 100 - qrPct : 0

  return (
    <div className="space-y-4">
      {/* QR row */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-100">
              <QrCode className="h-3.5 w-3.5 text-emerald-600" />
            </div>
            <span className="text-sm font-semibold text-stone-900">QR Scan</span>
          </div>
          <div className="text-right">
            <span className="text-sm font-bold text-emerald-600">{qrCount.toLocaleString()}</span>
            <span className="text-xs text-stone-400 ml-1">groups</span>
            <span className="text-xs text-stone-400 ml-2">({qrPct}%)</span>
          </div>
        </div>
        <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-500"
            style={{ width: `${qrPct}%` }}
          />
        </div>
        <p className="text-[11px] text-stone-400">{qrHeadcount.toLocaleString()} visitors via QR codes</p>
      </div>

      {/* Manual row */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-100">
              <ClipboardList className="h-3.5 w-3.5 text-sky-600" />
            </div>
            <span className="text-sm font-semibold text-stone-900">Manual Entry</span>
          </div>
          <div className="text-right">
            <span className="text-sm font-bold text-sky-600">{manualCount.toLocaleString()}</span>
            <span className="text-xs text-stone-400 ml-1">groups</span>
            <span className="text-xs text-stone-400 ml-2">({manualPct}%)</span>
          </div>
        </div>
        <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
          <div
            className="h-full rounded-full bg-sky-400 transition-all duration-500"
            style={{ width: `${manualPct}%` }}
          />
        </div>
        <p className="text-[11px] text-stone-400">{manualHeadcount.toLocaleString()} visitors via manual log</p>
      </div>

      {total > 1 && (
        <p className="text-xs text-center text-stone-400 pt-1 border-t border-stone-100">
          {qrPct}% of all visits logged digitally via QR
        </p>
      )}
    </div>
  )
}
