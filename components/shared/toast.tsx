"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AlertCircle, AlertTriangle, CheckCircle2, X } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * One notification style for the whole system (#385, #403): success, error and warning messages at the
 * upper right, just below the navigation bar, gone after 4–5 seconds. Admin and Manager pages move
 * their content down while one shows (--toast-space), so it doesn't cover their buttons. Call it only
 * once the action's result is known.
 */
type Kind = "success" | "error" | "warning"
interface Item { id: number; kind: Kind; message: string }
const STYLE = {
  success: { label: "Success notification", icon: CheckCircle2, box: "border-[#cfe9da] text-[#115C35]", mark: "text-[#115C35]", ms: 4000 },
  error: { label: "Error notification", icon: AlertCircle, box: "border-red-200 text-red-800", mark: "text-red-600", ms: 5000 },
  warning: { label: "Warning notification", icon: AlertTriangle, box: "border-amber-200 text-amber-900", mark: "text-[#D97706]", ms: 5000 },
} as const
const GAP = 12
let items: Item[] = []
let nextId = 1
const listeners = new Set<(i: Item[]) => void>()
const emit = () => listeners.forEach((l) => l(items))
function push(kind: Kind, message: string) {
  const id = nextId++
  items = [...items, { id, kind, message }].slice(-4)
  emit()
  setTimeout(() => dismiss(id), STYLE[kind].ms)
}
function dismiss(id: number) { items = items.filter((i) => i.id !== id); emit() }

export const toast = {
  success: (message: string) => push("success", message),
  error: (message: string) => push("error", message),
  warning: (message: string) => push("warning", message),
}

export function Toaster() {
  const [list, setList] = useState<Item[]>(items)
  const [top, setTop] = useState(64 + GAP)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => { listeners.add(setList); return () => { listeners.delete(setList) } }, [])
  // Below the page's navigation bar, wherever it is now (the demo site has a banner above it)
  useLayoutEffect(() => {
    const root = document.documentElement
    if (!list.length) { root.style.removeProperty("--toast-space"); return }
    const measure = () => {
      const bar = document.querySelector("[data-app-header]")?.getBoundingClientRect()
      setTop(Math.max(0, bar?.bottom ?? 0) + GAP)
      root.style.setProperty("--toast-space", `${(box.current?.offsetHeight ?? 0) + 8}px`)
    }
    measure()
    window.addEventListener("scroll", measure, { passive: true })
    window.addEventListener("resize", measure)
    return () => { window.removeEventListener("scroll", measure); window.removeEventListener("resize", measure) }
  }, [list])
  // Dismissing a notification isn't a click outside an open pop-up, so the pop-up stays open
  useEffect(() => {
    const el = box.current
    const stop = (e: Event) => e.stopPropagation()
    el?.addEventListener("pointerdown", stop)
    return () => el?.removeEventListener("pointerdown", stop)
  }, [])
  return (
    <div ref={box} aria-live="polite" style={{ top }} className="pointer-events-none fixed right-4 z-[10000] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2 sm:right-6 lg:right-8">
      {list.map((t) => {
        const { label, icon: Icon, box: look, mark } = STYLE[t.kind]
        return (
          <div key={t.id} role={t.kind === "success" ? "status" : "alert"} aria-label={label}
            className={cn("pointer-events-auto flex items-start gap-3 rounded-xl border bg-white px-4 py-3 text-sm shadow-lg animate-in fade-in slide-in-from-top-2", look)}>
            <Icon aria-hidden className={cn("mt-0.5 h-5 w-5 shrink-0", mark)} />
            <p className="min-w-0 flex-1 break-words font-medium">{t.message}</p>
            <button type="button" aria-label="Dismiss notification" onClick={() => dismiss(t.id)} className="rounded p-0.5 text-stone-400 hover:text-stone-700"><X className="h-4 w-4" /></button>
          </div>
        )
      })}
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
