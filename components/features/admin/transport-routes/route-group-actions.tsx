"use client"

import { useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { MoreHorizontal, Pencil, ToggleLeft, ToggleRight } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { toast } from "@/components/shared/toast"
import { setRouteGroupActiveAction } from "@/app/admin/(protected)/transport-routes/actions"

/** One grouped route's actions: Edit its fares, and Deactivate / Reactivate one of them or all (#405) */
export function RouteGroupActions({ fares, isActive, label }: { fares: { id: string; name: string }[]; isActive: boolean; label: string }) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const verb = isActive ? "Deactivate" : "Reactivate"
  const Icon = isActive ? ToggleLeft : ToggleRight
  async function toggle(chosen: { id: string; name: string }[]) {
    const what = chosen.map((f) => f.name).join(", ")
    const many = chosen.length > 1
    const ok = await confirm(isActive
      ? { title: many ? "Deactivate all fares on this route?" : `Deactivate the ${what} fare?`, description: `${label} (${what}) moves to Deactivated Routes and is no longer used in travel guides, itineraries or transport costs. Nothing is deleted.`, confirmLabel: "Deactivate", tone: "danger" }
      : { title: many ? "Reactivate all fares on this route?" : `Reactivate the ${what} fare?`, description: `${label} (${what}) returns to Active Routes and is used again for transport costs.`, confirmLabel: "Reactivate" })
    if (!ok) return
    startTransition(async () => {
      const r = await setRouteGroupActiveAction(chosen.map((f) => f.id), !isActive)
      if (!r.success) { toast.error(r.error); return }
      toast.success(`${many ? "Fare route" : `${what} fare`} ${isActive ? "deactivated" : "reactivated"}.`)
      router.refresh()
    })
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" aria-label={`Actions for ${label}`} disabled={isPending}><MoreHorizontal className="h-4 w-4" /></Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild><Link href={`/admin/transport-routes/${fares[0].id}/edit`}><Pencil className="mr-2 h-4 w-4" />Edit Fares</Link></DropdownMenuItem>
        <DropdownMenuSeparator />
        {fares.map((f) => (
          <DropdownMenuItem key={f.id} onClick={() => void toggle([f])} className={isActive ? "text-red-600 focus:text-red-700" : undefined}><Icon className="mr-2 h-4 w-4" />{verb} {f.name}</DropdownMenuItem>
        ))}
        {fares.length > 1 && (
          <DropdownMenuItem onClick={() => void toggle(fares)} className={isActive ? "text-red-600 focus:text-red-700" : undefined}><Icon className="mr-2 h-4 w-4" />{verb} All Fares</DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
