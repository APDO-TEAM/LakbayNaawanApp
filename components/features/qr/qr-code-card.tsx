"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import { Download, Loader2, QrCode } from "lucide-react"
import { Button } from "@/components/ui/button"
import { generateQRDataURL, type QRType } from "@/lib/services/qr-code.service"

interface QRCodeCardProps {
  spotId: string
  spotName: string
  type: QRType
  title: string
  description: string
  color?: string
}

export function QRCodeCard({
  spotId,
  spotName,
  type,
  title,
  description,
  color = "#059669",
}: QRCodeCardProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    generateQRDataURL(spotId, type).then((url) => {
      if (!cancelled) {
        setDataUrl(url)
        setLoading(false)
      }
    })
    return () => { cancelled = true }
  }, [spotId, type])

  const downloadUrl = `/api/qr/download?spotId=${spotId}&type=${type}`

  return (
    <div className="bg-white rounded-2xl border border-stone-200 p-6 flex flex-col items-center text-center">
      <div
        className="flex h-10 w-10 items-center justify-center rounded-xl mb-3"
        style={{ backgroundColor: color + "18" }}
      >
        <QrCode className="h-5 w-5" style={{ color }} />
      </div>
      <h3 className="font-semibold text-stone-900 mb-1">{title}</h3>
      <p className="text-xs text-stone-500 mb-5 max-w-xs">{description}</p>

      {loading ? (
        <div className="flex h-48 w-48 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-stone-300" />
        </div>
      ) : dataUrl ? (
        <div className="rounded-xl overflow-hidden border-2 border-stone-100 mb-5 shadow-sm">
          <Image
            src={dataUrl}
            alt={`QR code for ${title} - ${spotName}`}
            width={192}
            height={192}
            className="block"
            unoptimized
          />
        </div>
      ) : (
        <div className="h-48 w-48 flex items-center justify-center text-sm text-stone-400 mb-5">
          Failed to generate
        </div>
      )}

      <Button
        asChild
        className="w-full rounded-xl"
        style={{ backgroundColor: color }}
      >
        <a href={downloadUrl} download>
          <Download className="mr-2 h-4 w-4" />
          Download PNG
        </a>
      </Button>
    </div>
  )
}
