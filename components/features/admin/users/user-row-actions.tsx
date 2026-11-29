"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { setManagerStatusAction } from "@/app/admin/(protected)/users/actions"
import { toast } from "@/components/shared/toast"

interface UserRowActionsProps {
  id: string
  label: string
  isSelf: boolean
  role: string
  status: string
}

// Manager accounts: Activate / Deactivate after a confirmation (#166). Admin accounts have no actions.
export function UserRowActions({ id, label, isSelf, role, status }: UserRowActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (isSelf || role !== "MANAGER") return null
  const deactivate = status === "ACTIVE"
  const verb = deactivate ? "Deactivate" : "Activate"

  function handleConfirm() {
    setError(null)
    startTransition(async () => {
      const result = await setManagerStatusAction(id, deactivate ? "INACTIVE" : "ACTIVE")
      if (!result.success) { toast.error(result.error);
        setError(result.error)
        return
      }
      toast.success("Status updated successfully.")
      setConfirmOpen(false)
      router.refresh()
    })
  }

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className={deactivate
          ? "h-8 rounded-lg border-red-200 text-red-700 hover:bg-red-50 hover:text-red-800"
          : "h-8 rounded-lg border-emerald-200 text-emerald-700 hover:bg-emerald-50 hover:text-emerald-800"}
        aria-label={`${verb} ${label}`}
        onClick={() => { setError(null); setConfirmOpen(true) }}
      >
        {verb}
      </Button>

      <Dialog open={confirmOpen} onOpenChange={(open) => { if (!isPending) setConfirmOpen(open) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{verb} Account</DialogTitle>
            <DialogDescription>
              Are you sure you want to {verb.toLowerCase()} this Manager account?
              <span className="mt-2 block font-medium text-stone-700">{label}</span>
            </DialogDescription>
          </DialogHeader>
          {error && <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isPending}
              className={deactivate ? "bg-red-600 hover:bg-red-700 text-white" : "bg-emerald-600 hover:bg-emerald-700 text-white"}
            >
              {isPending ? `${verb.replace(/e$/, "")}ing…` : verb}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
