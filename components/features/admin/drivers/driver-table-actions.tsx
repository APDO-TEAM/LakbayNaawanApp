"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Trash2, ToggleLeft, ToggleRight, BanIcon } from "lucide-react"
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
import { setDriverAvailabilityAction, deleteDriverAction } from "@/app/admin/(protected)/drivers/actions"
import type { DriverAvailability } from "@prisma/client"

interface DriverTableActionsProps {
  id: string
  name: string
  availability: DriverAvailability
}

export function DriverTableActions({ id, name, availability }: DriverTableActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmDelete, setConfirmDelete] = useState(false)

  function handleSetAvailability(next: DriverAvailability) {
    startTransition(async () => {
      await setDriverAvailabilityAction(id, next)
      router.refresh()
    })
  }

  function handleDelete() {
    startTransition(async () => {
      await deleteDriverAction(id)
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
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => router.push(`/admin/drivers/${id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
          {availability !== "AVAILABLE" && (
            <DropdownMenuItem
              onClick={() => handleSetAvailability("AVAILABLE")}
              disabled={isPending}
            >
              <ToggleRight className="mr-2 h-4 w-4 text-emerald-600" />
              Mark Available
            </DropdownMenuItem>
          )}
          {availability !== "BOOKED" && (
            <DropdownMenuItem
              onClick={() => handleSetAvailability("BOOKED")}
              disabled={isPending}
            >
              <ToggleLeft className="mr-2 h-4 w-4 text-amber-600" />
              Mark Booked
            </DropdownMenuItem>
          )}
          {availability !== "INACTIVE" && (
            <DropdownMenuItem
              onClick={() => handleSetAvailability("INACTIVE")}
              disabled={isPending}
            >
              <BanIcon className="mr-2 h-4 w-4 text-stone-500" />
              Mark Inactive
            </DropdownMenuItem>
          )}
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
            <DialogTitle>Delete driver?</DialogTitle>
            <DialogDescription>
              &ldquo;{name}&rdquo; will be permanently deleted. This cannot be undone.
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
