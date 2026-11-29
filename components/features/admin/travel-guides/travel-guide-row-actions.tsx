"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { deleteSpotTravelGuideAction } from "@/app/admin/(protected)/travel-guides/actions"
import { toast } from "@/components/shared/toast"

export function TravelGuideRowActions({ id, spotName }: { id: string; spotName: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  function handleDelete() {
    setError(null)
    startTransition(async () => {
      const r = await deleteSpotTravelGuideAction(id)
      if (!r.success) { toast.error(r.error); setError(r.error); return }
      toast.success("Deleted successfully.")
      setOpen(false)
      router.refresh()
    })
  }

  return (
    <div className="flex justify-end gap-2">
      <Button asChild variant="outline" size="sm" className="rounded-lg">
        <Link href={`/admin/travel-guides/${id}/edit`}><Pencil className="mr-1.5 h-3.5 w-3.5" />Edit</Link>
      </Button>
      <Button variant="outline" size="sm" className="rounded-lg text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setOpen(true)}>
        <Trash2 className="mr-1.5 h-3.5 w-3.5" />Delete
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete this Travel Guide?</DialogTitle>
            <DialogDescription>The guide for {spotName} will be removed. Its page will show &ldquo;Travel Guide Not Available&rdquo;. Fare routes are not affected.</DialogDescription>
          </DialogHeader>
          {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isPending}>Cancel</Button>
            <Button onClick={handleDelete} disabled={isPending} className="bg-red-600 text-white hover:bg-red-700">{isPending ? "Deleting…" : "Delete Guide"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
