"use client"

import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react"
import { AlertTriangle, CheckCircle2 } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export interface ConfirmOptions {
  title: string
  description?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /** "danger" for delete/reject/remove (red), "default" for approve/submit/finalize (green). */
  tone?: "danger" | "default"
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>

const ConfirmContext = createContext<ConfirmFn | null>(null)

/**
 * One confirmation panel for major or hard-to-reverse actions
 * (Revision Report v3 §1.2): Major action → panel → Confirm runs it / Cancel changes nothing.
 */
export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ConfirmOptions | null>(null)
  const resolver = useRef<((ok: boolean) => void) | null>(null)

  const confirm = useCallback<ConfirmFn>((opts) => {
    setOptions(opts)
    return new Promise<boolean>((resolve) => { resolver.current = resolve })
  }, [])

  function close(ok: boolean) {
    resolver.current?.(ok)
    resolver.current = null
    setOptions(null)
  }

  const danger = options?.tone === "danger"
  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog open={!!options} onOpenChange={(open) => { if (!open) close(false) }}>
        <DialogContent className="sm:max-w-md" aria-label="Confirm action">
          <DialogHeader>
            <div className="flex items-start gap-3">
              <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", danger ? "bg-red-50 text-red-600" : "bg-emerald-50 text-emerald-600")}>
                {danger ? <AlertTriangle className="h-5 w-5" /> : <CheckCircle2 className="h-5 w-5" />}
              </span>
              <div className="space-y-1 pt-1">
                <DialogTitle>{options?.title}</DialogTitle>
                {options?.description && <DialogDescription className="text-sm text-stone-600">{options.description}</DialogDescription>}
              </div>
            </div>
          </DialogHeader>
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1 rounded-xl" onClick={() => close(false)}>{options?.cancelLabel ?? "Cancel"}</Button>
            <Button className={cn("flex-1 rounded-xl text-white", danger ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700")}
              onClick={() => close(true)}>
              {options?.confirmLabel ?? "Confirm"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  )
}

/** `if (await confirm({...})) doIt()`. Without a provider it falls back to the browser prompt. */
export function useConfirm(): ConfirmFn {
  const ctx = useContext(ConfirmContext)
  return ctx ?? (async (o) => window.confirm(o.title))
}
