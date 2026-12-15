"use client"

import { useCallback } from "react"
import { useRouter } from "next/navigation"
import { useRealtimeSync } from "@/hooks/use-realtime-sync"

const TABLES = [{ table: "PublicDestinationRevision", event: "UPDATE" as const }]

export function DestinationsRealtimeRefresh() {
  const router = useRouter()
  const refresh = useCallback(() => router.refresh(), [router])

  useRealtimeSync({
    channelName: "public-destinations",
    tables: TABLES,
    onChange: refresh,
    debounceMs: 300,
  })

  return null
}
