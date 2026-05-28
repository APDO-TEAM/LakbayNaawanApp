"use client"

import { useEffect } from "react"
import { AlertTriangle, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Log to monitoring service in production
    if (process.env.NODE_ENV === "production") {
      console.error("Global error:", error.digest ?? "unknown")
    }
  }, [error])

  return (
    <html lang="en">
      <body className="bg-stone-50 antialiased">
        <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-50 mb-6">
            <AlertTriangle className="h-8 w-8 text-red-500" />
          </div>
          <h1 className="text-2xl font-bold text-stone-900 mb-2">
            Something went wrong
          </h1>
          <p className="text-stone-500 max-w-sm mb-6">
            An unexpected error occurred. Our team has been notified. Please try
            refreshing the page.
          </p>
          {error.digest && (
            <p className="text-xs text-stone-400 mb-4">Error ID: {error.digest}</p>
          )}
          <Button
            onClick={reset}
            className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        </div>
      </body>
    </html>
  )
}
