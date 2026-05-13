"use client"

import { useEffect } from "react"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") {
      console.error("Dashboard error:", error.digest)
    }
  }, [error])

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 mb-4">
        <AlertTriangle className="h-7 w-7 text-red-500" />
      </div>
      <h2 className="text-xl font-bold text-stone-900 mb-2">Something went wrong</h2>
      <p className="text-stone-500 text-sm max-w-sm mb-5">
        An error occurred loading this section. Please try again.
      </p>
      <div className="flex gap-3">
        <Button onClick={reset} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" size="sm">
          <RefreshCw className="mr-2 h-3.5 w-3.5" />
          Retry
        </Button>
      </div>
    </div>
  )
}
