"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Trash2, ToggleLeft, ToggleRight, Eye } from "lucide-react"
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
import { updateActivityListingAction, deleteActivityListingAction } from "@/app/admin/(protected)/activities/actions"
import { useConfirm } from "@/components/shared/confirm-dialog"

interface ActivityTableActionsProps {
  id: string
  name: string
  slug: string
  isActive: boolean
}

export function ActivityTableActions({ id, name, slug, isActive }: ActivityTableActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [confirmDelete, setConfirmDelete] = useState(false)

  async function handleToggleActive() {
    if (isActive && !(await confirm({ title: "Deactivate this activity?", description: "It will no longer be listed publicly or offered to destinations.", confirmLabel: "Deactivate", tone: "danger" }))) return
    startTransition(async () => {
      await updateActivityListingAction(id, { isActive: !isActive })
      router.refresh()
    })
  }

  function handleDelete() {
    startTransition(async () => {
      await deleteActivityListingAction(id)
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
            <a href={`/activities/${slug}`} target="_blank" rel="noopener noreferrer">
              <Eye className="mr-2 h-4 w-4" />
              View Public
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push(`/admin/activities/${id}/edit`)}>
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
                Activate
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
            <DialogTitle>Delete activity?</DialogTitle>
            <DialogDescription>
              &ldquo;{name}&rdquo; will be permanently deleted, including its advertisements. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)} disabled={isPending}>
              Cancel
            </Button>
            <Button onClick={handleDelete} disabled={isPending} className="bg-red-600 hover:bg-red-700 text-white">
              {isPending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
