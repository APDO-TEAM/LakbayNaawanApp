"use client"

import { useState, useEffect } from "react"
import Image from "@/components/shared/safe-image"
import { Download, Loader2, QrCode, Copy, Check, ExternalLink, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { generateQRDataURL, getQRUrl, type QRType } from "@/lib/services/qr-code.service"

interface QRCodeCardProps {
  spotId: string
  spotSlug?: string
  spotName: string
  type: QRType
  title: string
  description: string
  color?: string
  accentBg?: string
  /** Set for an accommodation-only Visitor Check-In QR (spotId is then the accommodation's id). */
  accommodation?: boolean
  /** #383: inside an establishment card — no outer border; header strip, centred QR, one row of actions */
  embedded?: boolean
}

export function QRCodeCard({
  spotId,
  spotSlug,
  spotName,
  type,
  title,
  description,
  color = "#059669",
  accentBg = "bg-emerald-50",
  accommodation = false,
  embedded = false,
}: QRCodeCardProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)

  const slugOrId = spotSlug ?? spotId
  const publicUrl = getQRUrl(slugOrId, type)
  const downloadUrl = `/api/qr/download?${accommodation ? "accommodationId" : "spotId"}=${spotId}&type=${type}`

  useEffect(() => {
    let cancelled = false
    generateQRDataURL(slugOrId, type).then((url) => {
      if (!cancelled) {
        setDataUrl(url)
        setLoading(false)
      }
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
    win.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>QR Code — ${spotName}</title>
          <style>
            body { font-family: system-ui, sans-serif; text-align: center; padding: 40px; }
            h1 { font-size: 22px; margin-bottom: 4px; color: #1c1917; }
            p { color: #78716c; font-size: 13px; margin-bottom: 20px; }
            img { width: 240px; height: 240px; display: block; margin: 0 auto 16px; }
            .url { font-size: 11px; color: #78716c; word-break: break-all; margin-top: 8px; }
            .badge { display: inline-block; background: ${color}22; color: ${color}; border: 1px solid ${color}44; border-radius: 999px; font-size: 11px; font-weight: 600; padding: 2px 12px; margin-bottom: 12px; }
            .footer { margin-top: 24px; font-size: 11px; color: #a8a29e; border-top: 1px solid #e7e5e4; padding-top: 12px; }
          </style>
        </head>
        <body>
          <div class="badge">LakbayNaawan Tourism</div>
          <h1>${spotName}</h1>
          <p>${type === "visitor-log" ? "Check-In & Review QR — Scan to check in, then rate and review" : "Feedback QR — Scan to leave a review"}</p>
          <img src="${dataUrl}" alt="QR Code" />
          <p class="url">${publicUrl}</p>
          <div class="footer">Municipality of Naawan Tourism Office · Naawan, Misamis Oriental</div>
        </body>
      </html>
    `)
    win.document.close()
    win.focus()
    win.print()
  }

  const typeLabel = type === "visitor-log" ? "Check-In & Review" : "Feedback"
  const typeColor = type === "visitor-log" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-sky-50 text-sky-700 border-sky-200"

  return (
    <div className={embedded ? "space-y-4" : "bg-white rounded-2xl border border-stone-200 shadow-sm overflow-hidden"}>
      {/* Header */}
      <div className={embedded ? `${accentBg} rounded-xl px-5 py-4` : `${accentBg} border-b px-5 py-4`}
        style={embedded ? undefined : { borderColor: color + "20" }}>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl shrink-0" style={{ backgroundColor: color + "18" }}>
              <QrCode className="h-5 w-5" style={{ color }} />
            </div>
            <div>
              <h3 className="font-bold text-stone-900 text-sm">{title}</h3>
              <p className="text-xs text-stone-500 leading-relaxed mt-0.5">{description}</p>
            </div>
          </div>
          <Badge variant="outline" className={`text-[10px] rounded-full shrink-0 ${typeColor}`}>
            {typeLabel}
          </Badge>
        </div>
      </div>

      {/* QR Code */}
      <div className={embedded ? "flex flex-col items-center" : "flex flex-col items-center px-5 py-5"}>
        {loading ? (
          <div className="flex h-48 w-48 items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-stone-300" />
          </div>
        ) : dataUrl ? (
          <div className="rounded-2xl overflow-hidden border-2 mb-2 shadow-sm" style={{ borderColor: color + "30" }}>
            <Image
              src={dataUrl}
              alt={`${title} QR code for ${spotName}`}
              width={embedded ? 240 : 200}
              height={embedded ? 240 : 200}
              className="block"
              unoptimized
            />
          </div>
        ) : (
          <div className="h-48 w-48 flex items-center justify-center text-sm text-stone-400 bg-stone-50 rounded-2xl border border-stone-200 mb-2">
            Failed to generate
          </div>
        )}

        {/* URL preview */}
        <p className="text-[10px] text-stone-400 text-center truncate max-w-full px-2 mb-4"
          title={publicUrl}>
          {publicUrl.replace(/^https?:\/\/[^/]+/, "")}
        </p>

        {/* Action buttons */}
        <div className={embedded ? "grid w-full grid-cols-2 gap-2 sm:grid-cols-4 [&_a]:h-11 [&_button]:h-11 [&_a]:text-sm [&_button]:text-sm" : "w-full space-y-2"}>
          <div className={embedded ? "contents" : "grid grid-cols-2 gap-2"}>
            <Button
              asChild
              size="sm"
              className="rounded-xl h-9 text-white text-xs"
              style={{ backgroundColor: color }}
            >
              <a href={downloadUrl} download>
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Download
              </a>
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl h-9 text-xs"
              onClick={handlePrint}
              disabled={!dataUrl}
            >
              <Printer className="mr-1.5 h-3.5 w-3.5" />
              Print
            </Button>
          </div>
          <div className={embedded ? "contents" : "grid grid-cols-2 gap-2"}>
            <Button
              size="sm"
              variant="outline"
              className="rounded-xl h-9 text-xs"
              onClick={handleCopy}
            >
              {copied ? (
                <><Check className="mr-1.5 h-3.5 w-3.5 text-emerald-600" />Copied!</>
              ) : (
                <><Copy className="mr-1.5 h-3.5 w-3.5" />Copy Link</>
              )}
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="rounded-xl h-9 text-xs"
            >
              <a href={publicUrl} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                Preview
              </a>
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
