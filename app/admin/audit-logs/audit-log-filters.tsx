"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback } from "react"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"

const ACTIONS = [
  "ALL", "CREATE", "UPDATE", "DELETE", "ARCHIVE", "RESTORE",
  "ASSIGN", "UNASSIGN", "PUBLISH", "LOGIN", "LOGOUT", "CHECKIN",
]

export function AuditLogFilters({ currentAction }: { currentAction: string }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const update = useCallback(
    (updates: Record<string, string | undefined>) => {
      const p = new URLSearchParams(searchParams.toString())
      Object.entries(updates).forEach(([k, v]) => {
        if (!v || v === "ALL") p.delete(k)
        else p.set(k, v)
      })
      p.delete("page")
      router.push(`${pathname}?${p.toString()}`)
    },
    [router, pathname, searchParams]
  )

  return (
    <div className="flex gap-3">
      <Select value={currentAction} onValueChange={(v) => update({ action: v })}>
        <SelectTrigger className="w-44">
          <SelectValue placeholder="Filter by action" />
        </SelectTrigger>
        <SelectContent>
          {ACTIONS.map((a: string) => (
            <SelectItem key={a} value={a}>{a === "ALL" ? "All Actions" : a}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
