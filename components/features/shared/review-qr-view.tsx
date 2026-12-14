"use client"

import { useState } from "react"
import Image from "@/components/shared/safe-image"
import { Check, Copy, Download, ExternalLink, Printer, QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { openReviewQRPrint } from "@/components/features/shared/review-qr-print-button"

const SERVICE_STYLE = { SPOT: "bg-emerald-50 text-emerald-800 border-emerald-200", ACCOMMODATION: "bg-blue-50 text-blue-700 border-blue-200", DINING: "bg-orange-50 text-orange-700 border-orange-200" } as const
const COLOR = "#0369a1"

/**
 * The Review QR card (#300), laid out like the Visitor Check-In QR card: header, a large centred QR, the
 * services visitors can review, and Download, Print, Copy Link and Preview.
 */
export function ReviewQRView({ dataUrl, reviewUrl, downloadHref, name, location, services, embedded = false }: {
  dataUrl: string
  reviewUrl: string
  downloadHref: string
  name: string
  location: string
  services: { kind: keyof typeof SERVICE_STYLE; label: string }[]
  /** #383: inside an establishment card — no outer border; centred QR, one row of actions */
  embedded?: boolean
}) {
  const [copied, setCopied] = useState(false)
  function copy() {
    void navigator.clipboard.writeText(reviewUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }
  return (
    <section aria-label="Feedback QR Code" className={embedded ? "space-y-4" : "bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden"}>
      <div className={embedded ? "bg-sky-50 rounded-xl px-5 py-4" : "bg-sky-50 border-b px-5 py-4"} style={embedded ? undefined : { borderColor: COLOR + "20" }}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0" style={{ backgroundColor: COLOR + "18" }}>
              <QrCode className="h-5 w-5" style={{ color: COLOR }} />
            </div>
            <div>
              <h3 className="font-bold text-stone-900 text-sm">Feedback QR Code</h3>
              <p className="text-xs text-stone-500 leading-relaxed mt-0.5">Visitors scan it to rate and review {name}. No check-in needed.</p>
            </div>
          </div>
          <Badge variant="outline" className="text-[10px] rounded-full shrink-0 bg-sky-50 text-sky-700 border-sky-200">Review</Badge>
        </div>
      </div>

      <div className={embedded ? "flex flex-col items-center" : "flex flex-col items-center px-5 py-5"}>
        <div className="rounded-2xl overflow-hidden border-2 mb-2 shadow-sm" style={{ borderColor: COLOR + "30" }}>
          <Image src={dataUrl} alt={`Review QR code for ${name}`} width={embedded ? 240 : 200} height={embedded ? 240 : 200} className="block" unoptimized />
        </div>
        <p className="text-[10px] text-stone-400 text-center truncate max-w-full px-2 mb-3" title={reviewUrl}>{reviewUrl.replace(/^https?:\/\/[^/]+/, "")}</p>
        <ul aria-label="Available services" className="flex flex-wrap justify-center gap-1.5 mb-4">
          {services.map((s) => <li key={s.label} className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${SERVICE_STYLE[s.kind]}`}>{s.label}</li>)}
        </ul>
        <div className={embedded ? "grid w-full grid-cols-2 gap-2 sm:grid-cols-4 [&_a]:h-11 [&_button]:h-11 [&_a]:text-sm [&_button]:text-sm" : "w-full space-y-2"}>
          <div className={embedded ? "contents" : "grid grid-cols-2 gap-2"}>
            <Button asChild size="sm" className="rounded-xl h-9 text-white text-xs" style={{ backgroundColor: COLOR }}>
              <a href={downloadHref} download><Download className="mr-1.5 h-3.5 w-3.5" />Download</a>
            </Button>
            <Button size="sm" variant="outline" className="rounded-xl h-9 text-xs" onClick={() => openReviewQRPrint({ dataUrl, name, location, services: services.map((s) => s.label) })}>
              <Printer className="mr-1.5 h-3.5 w-3.5" />Print
            </Button>
          </div>
          <div className={embedded ? "contents" : "grid grid-cols-2 gap-2"}>
            <Button size="sm" variant="outline" className="rounded-xl h-9 text-xs" onClick={copy}>
              {copied ? <><Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />Copied!</> : <><Copy className="mr-1.5 h-3.5 w-3.5" />Copy Link</>}
            </Button>
            <Button asChild size="sm" variant="outline" className="rounded-xl h-9 text-xs">
              <a href={reviewUrl} target="_blank" rel="noopener noreferrer"><ExternalLink className="mr-1.5 h-3.5 w-3.5" />Preview</a>
            </Button>
          </div>
        </div>
      </div>
    </section>
  )
}
