"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Trash2, ToggleLeft, ToggleRight } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { setTransportRouteActiveAction, deleteTransportRouteAction } from "@/app/admin/(protected)/transport-routes/actions"
import { notify } from "@/components/shared/toast"

interface TransportRouteActionsProps {
  id: string
  isActive: boolean
  label: string
}

export function TransportRouteActions({ id, isActive, label }: TransportRouteActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const confirm = useConfirm()
  async function handleToggleActive() {
    // #333: deactivated routes move to the Deactivated Routes tab; Reactivate brings them back
    const ok = await confirm(isActive
      ? { title: "Deactivate this fare route?", description: `${label} moves to Deactivated Routes and is no longer used in travel guides, itineraries or transport costs. Nothing is deleted.`, confirmLabel: "Deactivate", tone: "danger" }
      : { title: "Reactivate this fare route?", description: `${label} moves back to Active Routes and is used again in travel guides, itineraries and transport costs.`, confirmLabel: "Reactivate" })
    if (!ok) return
    startTransition(async () => {
      notify(await setTransportRouteActiveAction(id, !isActive), "Status updated successfully.")
      router.refresh()
    })
  }

  function handleDelete() {
    startTransition(async () => {
      notify(await deleteTransportRouteAction(id), "Deleted successfully.")
      setConfirmDelete(false)
      router.refresh()
    })
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Actions">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => router.push(`/admin/transport-routes/${id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleToggleActive} disabled={isPending}>
            {isActive ? (
              <>
                <ToggleLeft className="mr-2 h-4 w-4 text-amber-600" />
                Deactivate
              </>
            ) : (
              <>
                <ToggleRight className="mr-2 h-4 w-4 text-emerald-600" />
                Reactivate
              </>
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="text-red-600 focus:text-red-600 focus:bg-red-50"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this route?</DialogTitle>
            <DialogDescription>
              &ldquo;{label}&rdquo; will be permanently deleted. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={isPending}>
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
