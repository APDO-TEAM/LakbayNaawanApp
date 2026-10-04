"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, Archive, RefreshCw, Eye, Trash2, AlertCircle, BadgeCheck, BadgeX } from "lucide-react"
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
import { archiveSpotAction, restoreSpotAction, deleteSpotAction, setSpotCertifiedAction } from "@/app/admin/(protected)/destinations/actions"
import type { SpotStatus } from "@/types/spot"

interface SpotTableActionsProps {
  id: string
  name: string
  slug: string
  status: SpotStatus
  isCertified?: boolean
}

export function SpotTableActions({ id, name, slug, status, isCertified = false }: SpotTableActionsProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [confirmAction, setConfirmAction] = useState<"archive" | "restore" | "delete" | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  function handleConfirm() {
    setDeleteError(null)
    startTransition(async () => {
      if (confirmAction === "archive") await archiveSpotAction(id)
      if (confirmAction === "restore") await restoreSpotAction(id)
      if (confirmAction === "delete") {
        const result = await deleteSpotAction(id)
        if (!result.success) {
          setDeleteError(result.error)
          return
        }
      }
      setConfirmAction(null)
      router.refresh()
    })
  }

  function handleToggleCertified() {
    startTransition(async () => {
      await setSpotCertifiedAction(id, !isCertified)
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
          <DropdownMenuItem onClick={handleToggleCertified} disabled={isPending}>
            {isCertified ? (
              <>
                <BadgeX className="mr-2 h-4 w-4 text-stone-500" />
                Remove Certification
              </>
            ) : (
              <>
                <BadgeCheck className="mr-2 h-4 w-4 text-emerald-600" />
                Mark Certified
              </>
            )}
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
          <DropdownMenuItem
            className="text-red-600 focus:text-red-600 focus:bg-red-50"
            onClick={() => { setDeleteError(null); setConfirmAction("delete") }}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={!!confirmAction} onOpenChange={() => { setConfirmAction(null); setDeleteError(null) }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {confirmAction === "archive"
                ? "Archive tourist spot?"
                : confirmAction === "restore"
                ? "Restore tourist spot?"
                : "Are you sure you want to permanently delete this destination?"}
            </DialogTitle>
            <DialogDescription>
              {confirmAction === "archive"
                ? `"${name}" will be archived and removed from the public catalog.`
                : confirmAction === "restore"
                ? `"${name}" will be restored to Draft status.`
                : `This destination will be removed from the system and will no longer be available for AI-generated itineraries.`}
            </DialogDescription>
          </DialogHeader>
          {deleteError && (
            <div className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2.5 text-xs text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              {deleteError}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => { setConfirmAction(null); setDeleteError(null) }} disabled={isPending}>
              Cancel
            </Button>
            <Button
              onClick={handleConfirm}
              disabled={isPending}
              className={
                confirmAction === "restore"
                  ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                  : "bg-red-600 hover:bg-red-700 text-white"
              }
            >
              {isPending
                ? "Processing…"
                : confirmAction === "archive"
                ? "Archive"
                : confirmAction === "restore"
                ? "Restore"
                : "Permanently Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
