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
import { toggleDiningAvailabilityAction, deleteDiningAction } from "@/app/admin/(protected)/dining/actions"
import type { DiningAvailability } from "@prisma/client"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { notify } from "@/components/shared/toast"

interface DiningTableActionsProps {
  id: string
  name: string
  availability: DiningAvailability
}

export function DiningTableActions({ id, name, availability }: DiningTableActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function handleToggleAvailability() {
    const next: DiningAvailability = availability === "AVAILABLE" ? "NOT_AVAILABLE" : "AVAILABLE"
    if (next === "NOT_AVAILABLE" && !(await confirm({ title: "Deactivate this dining establishment?", description: "It will be hidden from the public Dining page until you make it available again.", confirmLabel: "Deactivate", tone: "danger" }))) return
    startTransition(async () => {
      notify(await toggleDiningAvailabilityAction(id, next), "Status updated successfully.")
      router.refresh()
    })
  }

  function handleDelete() {
    startTransition(async () => {
      notify(await deleteDiningAction(id), "Deleted successfully.")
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
          <DropdownMenuItem onClick={() => router.push(`/admin/dining/${id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem onClick={handleToggleAvailability} disabled={isPending}>
            {availability === "AVAILABLE" ? (
              <>
                <ToggleLeft className="mr-2 h-4 w-4 text-amber-600" />
                Mark Not Available
              </>
            ) : (
              <>
                <ToggleRight className="mr-2 h-4 w-4 text-emerald-600" />
                Mark Available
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
            <DialogTitle>Delete dining place?</DialogTitle>
            <DialogDescription>
              &ldquo;{name}&rdquo; will be permanently deleted. This cannot be undone. Its manager account is also deleted
              (and signed out) unless it manages other establishments.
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
