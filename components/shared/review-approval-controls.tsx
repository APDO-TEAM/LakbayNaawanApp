"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, EyeOff, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useConfirm } from "@/components/shared/confirm-dialog"

/**
 * Approval actions for a pending record (Revision Report v3 §7.2): a filled green
 * "Approve Review" while pending; once approved, an Approved status with only a
 * small Hide action. Both ask first (§1.2).
 */
export function ReviewApprovalControls({
  isApproved,
  label = "Review",
  approve,
  hide,
  showStatus = true,
}: {
  isApproved: boolean
  /** What is being approved, e.g. "Review". */
  label?: string
  approve: () => Promise<unknown>
  hide: () => Promise<unknown>
  /** Off where the row already has a Status column. */
  showStatus?: boolean
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  async function run(kind: "approve" | "hide") {
    const ok = await confirm(
      kind === "approve"
        ? { title: `Approve this ${label.toLowerCase()}?`, description: "It will be shown publicly on the establishment's page.", confirmLabel: `Approve ${label}` }
        : { title: `Hide this ${label.toLowerCase()}?`, description: "It will no longer be shown publicly. You can approve it again later.", confirmLabel: "Hide", tone: "danger" }
    )
    if (!ok) return
    setError(null)
    startTransition(async () => {
      try {
        await (kind === "approve" ? approve() : hide())
        router.refresh()
      } catch (err) {
        // e.g. not this manager's establishment, or a dropped connection (#154/#165)
        setError(err instanceof Error ? err.message : "Couldn't update this review. Please try again.")
      }
    })
  }

  const message = error && <p role="alert" className="mt-1 max-w-56 text-right text-xs text-red-600">{error}</p>
  if (!isApproved) {
    return (
      <div className="flex flex-col items-end">
        <Button size="sm" onClick={() => run("approve")} disabled={isPending}
          className="h-8 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700">
          {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><CheckCircle2 className="mr-1 h-3.5 w-3.5" />Approve {label}</>}
        </Button>
        {message}
      </div>
    )
  }
  return (
    <div className="flex items-center justify-end gap-2">
      {showStatus && (
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
          <CheckCircle2 className="h-3.5 w-3.5" />Approved
        </span>
      )}
      <Button variant="ghost" size="sm" onClick={() => run("hide")} disabled={isPending}
        className="h-7 rounded-lg px-2 text-xs text-stone-500 hover:bg-red-50 hover:text-red-600" title="Hide from public">
        {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <><EyeOff className="mr-1 h-3.5 w-3.5" />Hide</>}
      </Button>
      {message}
    </div>
  )
}
