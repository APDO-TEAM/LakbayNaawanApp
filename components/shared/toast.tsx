"use client"

import { useEffect, useState } from "react"
import { AlertCircle, CheckCircle2, X } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * One notification style for the whole system (#385): a success or error message shown at the top
 * right after an action has finished (saved, added, updated, activated, deactivated, deleted…), then
 * gone after a few seconds. Call toast.success / toast.error only once the action's result is known.
 */
type Kind = "success" | "error"
interface Item { id: number; kind: Kind; message: string }
let items: Item[] = []
let nextId = 1
const listeners = new Set<(i: Item[]) => void>()
const emit = () => listeners.forEach((l) => l(items))
function push(kind: Kind, message: string) {
  const id = nextId++
  items = [...items, { id, kind, message }].slice(-4)
  emit()
  setTimeout(() => dismiss(id), kind === "error" ? 7000 : 4000)
}
function dismiss(id: number) { items = items.filter((i) => i.id !== id); emit() }

export const toast = {
  success: (message: string) => push("success", message),
  error: (message: string) => push("error", message),
}

export function Toaster() {
  const [list, setList] = useState<Item[]>(items)
  useEffect(() => { listeners.add(setList); return () => { listeners.delete(setList) } }, [])
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 top-4 z-[10000] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {list.map((t) => (
        <div key={t.id} role={t.kind === "error" ? "alert" : "status"} aria-label={t.kind === "error" ? "Error notification" : "Success notification"}
          className={cn("pointer-events-auto flex items-start gap-3 rounded-xl border bg-white px-4 py-3 text-sm shadow-lg animate-in fade-in slide-in-from-top-2",
            t.kind === "error" ? "border-red-200 text-red-800" : "border-[#cfe9da] text-[#115C35]")}>
          {t.kind === "error" ? <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" /> : <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#115C35]" />}
          <p className="min-w-0 flex-1 font-medium">{t.message}</p>
          <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(t.id)} className="rounded p-0.5 text-stone-400 hover:text-stone-700"><X className="h-4 w-4" /></button>
        </div>
      ))}
    </div>
  )
}

/** Shows the outcome of a server action that returns { success, error } (#385), then hands it back */
export function notify<T>(result: T, successMessage: string): T {
  const r = result as unknown as { success?: boolean; error?: string } | null | undefined
  if (r && typeof r === "object" && "success" in r) {
    if (r.success) toast.success(successMessage)
    else toast.error(r.error || "Something went wrong. Please try again.")
  }
  return result
}
