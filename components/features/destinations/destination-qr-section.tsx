"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  QrCode, Users, Star, Download, Copy, Check,
  Printer, Loader2, ExternalLink, Scan,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { generateQRDataURL, getQRUrl } from "@/lib/services/qr-code.service"

interface DestinationQRSectionProps {
  spotId: string
  spotSlug: string
  spotName: string
}

interface QRCardInnerProps {
  slugOrId: string
  spotId: string
  spotName: string
  type: "visitor-log" | "feedback"
}

function QRCardInner({ slugOrId, spotId, spotName, type }: QRCardInnerProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const filename = `lakbay-naawan-${type}-${slugOrId}.png`

  const publicUrl = getQRUrl(slugOrId, type)
  const isVisitor = type === "visitor-log"

  const color = isVisitor ? "#059669" : "#0284C7"
  const actionHref = isVisitor ? `/visit/${slugOrId}` : `/review/${slugOrId}`

  useEffect(() => {
    let cancelled = false
    generateQRDataURL(slugOrId, type).then((url) => {
      if (!cancelled) { setDataUrl(url); setLoading(false) }
    })
    return () => { cancelled = true }
  }, [slugOrId, type])

  function handleCopy() {
    navigator.clipboard.writeText(publicUrl).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  function handlePrint() {
    const win = window.open("", "_blank")
    if (!win || !dataUrl) return
    const label = isVisitor ? "Visitor Log QR" : "Feedback QR"
    const instruction = isVisitor ? "Scan upon arrival to log your visit" : "Scan after your visit to leave a review"
    win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>${label} — ${spotName}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, sans-serif; padding: 32px; text-align: center; color: #1c1917; }
    .brand { font-size: 12px; font-weight: 700; color: ${color}; letter-spacing: 0.08em; text-transform: uppercase; margin-bottom: 6px; }
    .spot { font-size: 22px; font-weight: 800; margin-bottom: 4px; }
    .label { font-size: 13px; font-weight: 600; color: #78716c; margin-bottom: 16px; }
    img { width: 220px; height: 220px; display: block; margin: 0 auto 12px; border: 2px solid #e7e5e4; border-radius: 12px; }
    .instruction { font-size: 13px; color: #57534e; margin-bottom: 8px; font-weight: 500; }
    .url { font-size: 10px; color: #a8a29e; word-break: break-all; max-width: 260px; margin: 0 auto 20px; }
    .footer { font-size: 10px; color: #a8a29e; border-top: 1px solid #e7e5e4; padding-top: 12px; }
    @media print { body { padding: 16px; } }
  </style>
</head>
<body>
  <div class="brand">LakbayNaawan Tourism</div>
  <div class="spot">${spotName}</div>
  <div class="label">${label}</div>
  <img src="${dataUrl}" alt="${label}" />
  <div class="instruction">${instruction}</div>
  <div class="url">${publicUrl}</div>
  <div class="footer">Municipality of Naawan Tourism Office · Naawan, Misamis Oriental, Philippines</div>
  <script>window.onload=()=>{window.print()}<\/script>
</body>
</html>`)
    win.document.close()
  }

  return (
    <div className={`rounded-2xl border-2 overflow-hidden ${isVisitor ? "border-emerald-200" : "border-sky-200"}`}>
      {/* Header */}
      <div className={`px-4 py-3 flex items-center gap-2.5 ${isVisitor ? "bg-emerald-600" : "bg-sky-600"}`}>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/20">
          {isVisitor
            ? <Users className="h-4 w-4 text-white" />
            : <Star className="h-4 w-4 text-white" />
          }
        </div>
        <div>
          <p className="font-bold text-white text-sm leading-tight">
            {isVisitor ? "Visitor Log QR" : "Feedback QR"}
          </p>
          <p className="text-white/75 text-[10px]">
            {isVisitor ? "Place at entrance" : "Place at exit"}
          </p>
        </div>
        <div className="ml-auto">
          <Scan className="h-4 w-4 text-white/60" />
        </div>
      </div>

      {/* QR image */}
      <div className="bg-white flex flex-col items-center px-4 pt-4 pb-3">
        {loading ? (
          <div className="h-44 w-44 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-stone-300" />
          </div>
        ) : dataUrl ? (
          <div className="rounded-xl overflow-hidden border border-stone-100 shadow-sm mb-2">
            <Image
              src={dataUrl}
              alt={`${isVisitor ? "Visitor Log" : "Feedback"} QR code for ${spotName}`}
              width={176}
              height={176}
              unoptimized
              className="block"
            />
          </div>
        ) : (
          <div className="h-44 w-44 flex items-center justify-center bg-stone-50 rounded-xl border border-stone-200 mb-2">
            <QrCode className="h-10 w-10 text-stone-300" />
          </div>
        )}

        {/* URL preview */}
        <p
          className="text-[9px] text-stone-400 text-center truncate w-full px-1 mb-3"
          title={publicUrl}
        >
          {publicUrl.replace(/^https?:\/\/[^/]+/, "")}
        </p>

        {/* Description */}
        <p className="text-xs text-stone-600 text-center leading-relaxed mb-4 px-1">
          {isVisitor
            ? "Scan upon arrival to record your visit and help Naawan Tourism monitor visitor activity."
            : "Scan after your visit to leave a review and help improve tourism services."
          }
        </p>

        {/* Primary CTA */}
        <Button
          asChild
          className={`w-full rounded-xl h-10 text-white text-sm font-semibold mb-2 ${
            isVisitor
              ? "bg-emerald-600 hover:bg-emerald-700"
              : "bg-sky-600 hover:bg-sky-700"
          }`}
        >
          <Link href={actionHref}>
            {isVisitor ? <Users className="mr-2 h-4 w-4" /> : <Star className="mr-2 h-4 w-4" />}
            {isVisitor ? "Log Your Visit" : "Leave Feedback"}
            <ExternalLink className="ml-auto h-3.5 w-3.5 opacity-60" />
          </Link>
        </Button>

        {/* Secondary actions */}
        <div className="flex gap-1.5 w-full">
          <button
            onClick={() => {
              if (!dataUrl) return
              const a = document.createElement("a")
              a.href = dataUrl
              a.download = filename
              a.click()
            }}
            disabled={!dataUrl}
            className="flex-1 flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 px-2 py-2 text-[11px] font-medium text-stone-600 transition-colors disabled:opacity-40"
            title="Download QR as PNG"
          >
            <Download className="h-3 w-3" />
            Download
          </button>
          <button
            onClick={handlePrint}
            disabled={!dataUrl}
            className="flex-1 flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 px-2 py-2 text-[11px] font-medium text-stone-600 transition-colors disabled:opacity-40"
            title="Print QR card"
          >
            <Printer className="h-3 w-3" />
            Print
          </button>
          <button
            onClick={handleCopy}
            className="flex-1 flex items-center justify-center gap-1 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 px-2 py-2 text-[11px] font-medium text-stone-600 transition-colors"
            title="Copy public link"
          >
            {copied
              ? <><Check className="h-3 w-3 text-emerald-600" />Copied</>
              : <><Copy className="h-3 w-3" />Copy</>
            }
          </button>
        </div>
      </div>
    </div>
  )
}

export function DestinationQRSection({ spotId, spotSlug, spotName }: DestinationQRSectionProps) {
  return (
    <div className="bg-white rounded-2xl border border-stone-100 p-4 sm:p-6">
      {/* Section header */}
      <div className="mb-5">
        <div className="flex items-center gap-2 mb-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-900">
            <QrCode className="h-4 w-4 text-white" />
          </div>
          <h2 className="text-base font-bold text-stone-900">Visit This Destination</h2>
        </div>
        <p className="text-xs text-stone-500 leading-relaxed ml-10">
          Scan the QR codes on-site, or use the quick actions below to log your visit and share feedback.
        </p>
      </div>

      {/* Two QR cards side by side */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <QRCardInner
          slugOrId={spotSlug}
          spotId={spotId}
          spotName={spotName}
          type="visitor-log"
        />
        <QRCardInner
          slugOrId={spotSlug}
          spotId={spotId}
          spotName={spotName}
          type="feedback"
        />
      </div>

      {/* Footer note */}
      <div className="mt-4 rounded-xl bg-stone-50 border border-stone-100 px-3 py-2.5 flex items-start gap-2">
        <QrCode className="h-3.5 w-3.5 text-stone-400 mt-0.5 shrink-0" />
        <p className="text-[10px] text-stone-500 leading-relaxed">
          QR codes are also available for download at{" "}
          <span className="font-semibold text-stone-600">/admin/qr-codes</span> (tourism staff) or{" "}
          <span className="font-semibold text-stone-600">/manager/qr-codes</span> (destination manager).
          Data is collected by the Naawan Tourism Office.
        </p>
      </div>
    </div>
  )
}
