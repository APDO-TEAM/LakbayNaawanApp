"use client"

import { useEffect, useRef } from "react"
import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js"
import { getSupabaseBrowserClient } from "@/lib/supabase/client"

export type RealtimeTableConfig = {
  table: string
  schema?: string
  event?: "*" | "INSERT" | "UPDATE" | "DELETE"
  filter?: string
}

type UseRealtimeSyncOptions = {
  channelName: string
  tables: RealtimeTableConfig[]
  onChange: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void
  debounceMs?: number
  enabled?: boolean
}

export function useRealtimeSync({
  channelName,
  tables,
  onChange,
  debounceMs = 200,
  enabled = true,
}: UseRealtimeSyncOptions) {
  const onChangeRef = useRef(onChange)
  useEffect(() => {
    onChangeRef.current = onChange
  }, [onChange])

  const tablesKey = JSON.stringify(tables)

  useEffect(() => {
    if (!enabled) return
    const supabase = getSupabaseBrowserClient()
    if (!supabase) return

    const parsedTables: RealtimeTableConfig[] = JSON.parse(tablesKey)
    if (parsedTables.length === 0) return

    let timer: ReturnType<typeof setTimeout> | null = null
    let latestPayload: RealtimePostgresChangesPayload<Record<string, unknown>> | null = null

    const channel = supabase.channel(channelName)

    for (const cfg of parsedTables) {
      channel.on(
        "postgres_changes",
        {
          event: cfg.event ?? "*",
          schema: cfg.schema ?? "public",
          table: cfg.table,
          ...(cfg.filter ? { filter: cfg.filter } : {}),
        },
        (payload) => {
          latestPayload = payload
          if (debounceMs <= 0) {
            onChangeRef.current(payload)
            return
          }
          if (timer) clearTimeout(timer)
          timer = setTimeout(() => {
            if (latestPayload) {
              onChangeRef.current(latestPayload)
            }
          }, debounceMs)
        }
      )
    }

    channel.subscribe()

    return () => {
      if (timer) clearTimeout(timer)
      supabase.removeChannel(channel)
    }
  }, [channelName, tablesKey, debounceMs, enabled])
}
