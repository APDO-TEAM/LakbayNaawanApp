"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Archive, Trash2 } from "lucide-react"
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
import { archiveDiningAction, deleteDiningAction } from "@/app/admin/dining/actions"
import type { DiningStatus } from "@prisma/client"

interface DiningTableActionsProps {
  id: string
  name: string
  status: DiningStatus
}

export function DiningTableActions({ id, name, status }: DiningTableActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmAction, setConfirmAction] = useState<"archive" | "delete" | null>(null)

  function handleConfirm() {
    startTransition(async () => {
      if (confirmAction === "archive") await archiveDiningAction(id)
      if (confirmAction === "delete") await deleteDiningAction(id)
      setConfirmAction(null)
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
          <DropdownMenuItem onClick={() => router.push(`/admin/dining/${id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {status !== "INACTIVE" && (
            <DropdownMenuItem onClick={() => setConfirmAction("archive")}>
              <Archive className="mr-2 h-4 w-4 text-amber-600" />
              Deactivate
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="text-red-600 focus:text-red-600 focus:bg-red-50"
            onClick={() => setConfirmAction("delete")}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "delete" ? "Delete" : "Deactivate"} establishment?
            </DialogTitle>
            <DialogDescription>
              {confirmAction === "delete"
                ? `"${name}" will be permanently deleted. This cannot be undone.`
                : `"${name}" will be set to Inactive.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmAction(null)} disabled={isPending}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isPending}
              className={
                confirmAction === "delete"
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-amber-600 hover:bg-amber-700 text-white"
              }
            >
              {isPending
                ? "Processing…"
                : confirmAction === "delete"
                ? "Delete"
                : "Deactivate"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
