"use client"

import { useState } from "react"
import { Copy, Check } from "lucide-react"

interface CopyQRLinkProps {
  spotId: string
  type: "visitor-log" | "feedback"
}

export function CopyQRLink({ spotId, type }: CopyQRLinkProps) {
  const [copied, setCopied] = useState(false)

  function handleCopy() {
    const path = type === "visitor-log" ? `/scan?spot=${spotId}` : `/feedback?spot=${spotId}`
    const url = `${window.location.origin}${path}`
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
