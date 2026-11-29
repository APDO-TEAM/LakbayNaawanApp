"use client"

import { useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, ToggleLeft, ToggleRight } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { toast } from "@/components/shared/toast"
import { setRouteGroupActiveAction } from "@/app/admin/(protected)/transport-routes/actions"

/** Edit and Deactivate / Reactivate for one grouped row (#380) */
export function RouteGroupActions({ ids, isActive, label }: { ids: string[]; isActive: boolean; label: string }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  async function toggle() {
    const ok = await confirm(isActive
      ? { title: "Deactivate this fare route?", description: `${label} moves to Deactivated Routes and is no longer used in travel guides, itineraries or transport costs. Nothing is deleted.`, confirmLabel: "Deactivate", tone: "danger" }
      : { title: "Reactivate this fare route?", description: `${label} returns to Active Routes and is used again for transport costs.`, confirmLabel: "Reactivate" })
    if (!ok) return
    startTransition(async () => {
      const r = await setRouteGroupActiveAction(ids, !isActive)
      if (!r.success) { toast.error(r.error); return }
      toast.success(isActive ? "Fare route deactivated." : "Fare route reactivated.")
      router.refresh()
    })
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={`Actions for ${label}`} disabled={isPending}><MoreHorizontal className="h-4 w-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><Link href={`/admin/transport-routes/${ids[0]}/edit`}><Pencil className="mr-2 h-4 w-4" />Edit</Link></DropdownMenuItem>
        <DropdownMenuItem onClick={() => void toggle()} className={isActive ? "text-red-600 focus:text-red-700" : undefined}>
          {isActive ? <><ToggleLeft className="mr-2 h-4 w-4" />Deactivate</> : <><ToggleRight className="mr-2 h-4 w-4" />Reactivate</>}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
