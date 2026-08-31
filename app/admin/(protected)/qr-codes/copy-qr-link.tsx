"use client"

import { useState } from "react"
import { Copy, Check } from "lucide-react"
import { getQRUrl, type QRType } from "@/lib/services/qr-code.service"

interface CopyQRLinkProps {
  spotId: string
  spotSlug: string
  type: QRType
}

export function CopyQRLink({ spotId, spotSlug, type }: CopyQRLinkProps) {
  const [copied, setCopied] = useState(false)

  function handleCopy() {
    // Same slug-based URL the downloaded QR image itself encodes (see /api/qr/download) —
    // keeping these consistent avoids a working download but a dead copied link.
    const url = getQRUrl(spotSlug ?? spotId, type)
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <button
      onClick={handleCopy}
      className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-2 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-50 hover:border-stone-400 transition-colors"
      title={`Copy ${type === "visitor-log" ? "check-in" : "feedback"} page link`}
    >
      {copied ? (
        <><Check className="h-3 w-3 text-emerald-600" />Copied</>
      ) : (
        <><Copy className="h-3 w-3" />Link</>
      )}
    </button>
  )
}
