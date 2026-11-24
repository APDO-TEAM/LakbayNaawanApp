"use client"

import { useCallback, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { useConfirm } from "@/components/shared/confirm-dialog"

export const UNSAVED_CHANGES = {
  title: "Unsaved Changes",
  description: "You have unsaved changes on this form. If you leave now, they will be lost.",
  confirmLabel: "Discard Changes",
  cancelLabel: "Continue Editing",
  tone: "danger" as const,
}

/**
 * Unsaved Changes (#284): while `dirty`, leaving the form through any link on the page (sidebar, Back,
 * breadcrumbs…) asks first — Continue Editing stays, Discard Changes leaves — and closing or reloading
 * the tab gets the browser's own warning. Returns `leave(to)` for the form's own Cancel buttons.
 */
export function useUnsavedChanges(dirty: boolean) {
  const confirm = useConfirm()
  const router = useRouter()
  const dirtyRef = useRef(dirty)
  useEffect(() => { dirtyRef.current = dirty }, [dirty])

  const askToLeave = useCallback(async () => !dirtyRef.current || (await confirm(UNSAVED_CHANGES)), [confirm])

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!dirtyRef.current) return
      e.preventDefault()
      e.returnValue = ""
    }
    function onClick(e: MouseEvent) {
      if (!dirtyRef.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return
      const url = new URL(a.href, window.location.href)
      if (url.origin !== window.location.origin || (url.pathname === window.location.pathname && url.search === window.location.search)) return
      e.preventDefault()
      e.stopPropagation()
      void askToLeave().then((ok) => { if (ok) { dirtyRef.current = false; router.push(url.pathname + url.search + url.hash) } })
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    document.addEventListener("click", onClick, true)
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload)
      document.removeEventListener("click", onClick, true)
    }
  }, [askToLeave, router])

  return useCallback(async (to: string) => {
    if (!(await askToLeave())) return
    dirtyRef.current = false
    router.push(to)
  }, [askToLeave, router])
}
