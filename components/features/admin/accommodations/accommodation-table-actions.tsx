"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Trash2, Archive, RefreshCw, Eye } from "lucide-react"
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
import { updateAccommodationAction, deleteAccommodationAction } from "@/app/admin/(protected)/accommodations/actions"
import type { AccommodationStatus } from "@prisma/client"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { notify } from "@/components/shared/toast"

interface AccommodationTableActionsProps {
  id: string
  name: string
  slug: string
  status: AccommodationStatus
}

export function AccommodationTableActions({ id, name, slug, status }: AccommodationTableActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function handleArchive() {
    if (!(await confirm({ title: "Archive this accommodation?", description: "It will be hidden from the public Stay page until restored.", confirmLabel: "Archive", tone: "danger" }))) return
    startTransition(async () => {
      notify(await updateAccommodationAction(id, { status: "ARCHIVED" }), "Changes saved successfully.")
      router.refresh()
    })
  }

  function handleRestore() {
    startTransition(async () => {
      await updateAccommodationAction(id, { status: "PUBLISHED" }) // #285: restoring publishes it again
      router.refresh()
    })
  }

  function handleDelete() {
    startTransition(async () => {
      notify(await deleteAccommodationAction(id), "Deleted successfully.")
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
        <DropdownMenuContent align="end" className="w-44">
          <DropdownMenuItem asChild>
            <a href={`/accommodations/${slug}`} target="_blank" rel="noopener noreferrer">
              <Eye className="mr-2 h-4 w-4" />
              View Public
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push(`/admin/accommodations/${id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {status === "ARCHIVED" ? (
            <DropdownMenuItem onClick={handleRestore} disabled={isPending}>
              <RefreshCw className="mr-2 h-4 w-4 text-emerald-600" />
              Restore
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              className="text-red-600 focus:text-red-600 focus:bg-red-50"
              onClick={handleArchive}
              disabled={isPending}
            >
              <Archive className="mr-2 h-4 w-4" />
              Archive
            </DropdownMenuItem>
          )}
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
            <DialogTitle>Delete accommodation?</DialogTitle>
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
