"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Archive, RefreshCw, Eye } from "lucide-react"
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
import { archiveSpotAction, restoreSpotAction } from "@/app/admin/(protected)/destinations/actions"
import type { SpotStatus } from "@/types/spot"

interface SpotTableActionsProps {
  id: string
  name: string
  slug: string
  status: SpotStatus
}

export function SpotTableActions({ id, name, slug, status }: SpotTableActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmAction, setConfirmAction] = useState<"archive" | "restore" | null>(null)

  function handleConfirm() {
    startTransition(async () => {
      if (confirmAction === "archive") await archiveSpotAction(id)
      if (confirmAction === "restore") await restoreSpotAction(id)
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
          <DropdownMenuItem asChild>
            <a href={`/destinations/${slug}`} target="_blank" rel="noopener noreferrer">
              <Eye className="mr-2 h-4 w-4" />
              View Public
            </a>
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push(`/admin/destinations/${id}/edit`)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {status === "ARCHIVED" ? (
            <DropdownMenuItem onClick={() => setConfirmAction("restore")}>
              <RefreshCw className="mr-2 h-4 w-4 text-emerald-600" />
              Restore
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              className="text-red-600 focus:text-red-600 focus:bg-red-50"
              onClick={() => setConfirmAction("archive")}
            >
              <Archive className="mr-2 h-4 w-4" />
              Archive
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={!!confirmAction} onOpenChange={() => setConfirmAction(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "archive" ? "Archive" : "Restore"} tourist spot?
            </DialogTitle>
            <DialogDescription>
              {confirmAction === "archive"
                ? `"${name}" will be archived and removed from the public catalog.`
                : `"${name}" will be restored to Draft status.`}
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
                confirmAction === "archive"
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }
            >
              {isPending ? "Processing…" : confirmAction === "archive" ? "Archive" : "Restore"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
