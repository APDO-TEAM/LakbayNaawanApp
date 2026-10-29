"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { deleteUserAction } from "@/app/admin/(protected)/users/actions"

interface UserRowActionsProps {
  id: string
  label: string
  isSelf: boolean
  establishmentNames?: string[]
}

export function UserRowActions({ id, label, isSelf, establishmentNames = [] }: UserRowActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function handleDelete() {
    setError(null)
    startTransition(async () => {
      const result = await deleteUserAction(id)
      if (!result.success) {
        setError(result.error)
        return
      }
      setConfirmOpen(false)
      router.refresh()
    })
  }

  if (isSelf) return null

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 text-stone-400 hover:text-red-600 hover:bg-red-50"
        aria-label="Delete user"
        onClick={() => { setError(null); setConfirmOpen(true) }}
      >
        <Trash2 className="h-4 w-4" />
      </Button>

      <Dialog open={confirmOpen} onOpenChange={(open) => { if (!isPending) setConfirmOpen(open) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this account?</DialogTitle>
            <DialogDescription>
              &ldquo;{label}&rdquo; will be permanently removed. This cannot be undone.
              {establishmentNames.length > 0 && (
                <> {establishmentNames.join(", ")} will be left without a manager.</>
              )}
              {" "}Any visitor logs, feedback, or saved itineraries linked to this account are kept, just unlinked.
            </DialogDescription>
          </DialogHeader>
          {error && <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              onClick={handleDelete}
              disabled={isPending}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
