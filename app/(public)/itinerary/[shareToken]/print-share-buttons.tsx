"use client"

import { useState } from "react"
import { Printer, Check, Link2 } from "lucide-react"
import { Button } from "@/components/ui/button"

export function PrintShareButtons({ shareToken }: { shareToken: string }) {
  const [copied, setCopied] = useState(false)

  function handleCopy() {
    const url = `${window.location.origin}/itinerary/${shareToken}`
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    })
  }

  return (
    <div className="flex flex-wrap gap-2">
      <Button
        variant="outline"
        className="rounded-xl"
        onClick={() => window.print()}
      >
        <Printer className="mr-2 h-4 w-4" />
        Print
      </Button>
      <Button
        variant="outline"
        className="rounded-xl"
        onClick={handleCopy}
      >
        {copied ? (
          <>
            <Check className="mr-2 h-4 w-4 text-emerald-600" />
            Copied!
          </>
        ) : (
          <>
            <Link2 className="mr-2 h-4 w-4" />
            Copy Link
          </>
        )}
      </Button>
    </div>
  )
}
