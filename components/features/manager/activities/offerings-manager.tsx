"use client"

import { useState, useTransition } from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { Plus, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ActivityIcon } from "@/components/shared/activity-icon"
import { removeOfferingAction } from "@/app/manager/activities/actions"
import { OfferingDialog, type OfficialActivity, type OfferingDetailsValues } from "./offering-dialog"
import { useConfirm } from "@/components/shared/confirm-dialog"

export interface ManagerOffering extends OfferingDetailsValues {
  id: string
  activity: OfficialActivity & { coverImage: string | null }
}

export function OfferingsManager({ spotId, spotName, offerings, official }: {
  spotId: string
  spotName: string
  offerings: ManagerOffering[]
  official: OfficialActivity[]
}) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const confirm = useConfirm()
  const [dialog, setDialog] = useState<{ mode: "add" } | { mode: "edit"; offering: ManagerOffering } | null>(null)
  const offered = new Set(offerings.map((o) => o.activity.id))
  const available = official.filter((a) => !offered.has(a.id))

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={() => setDialog({ mode: "add" })}>
          <Plus className="mr-1.5 h-4 w-4" />Add Activity Offered
        </Button>
      </div>

      {offerings.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          {spotName} doesn&apos;t list any activities yet. Add the activities visitors can do here.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {offerings.map((o) => {
            const photo = o.photoUrls[0] ?? o.activity.coverImage
            return (
              <div key={o.id} className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white">
                <div className="relative aspect-[16/9] bg-stone-100">
                  {photo ? <Image src={photo} alt={`${o.activity.name} at ${spotName}`} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
                    : <div className="flex h-full items-center justify-center"><ActivityIcon icon={o.activity.icon} className="h-10 w-10 text-stone-300" /></div>}
                  {o.photoUrls.length > 1 && <span className="absolute bottom-2 right-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">{o.photoUrls.length} photos</span>}
                  {o.photoUrls.length === 0 && <span className="absolute bottom-2 left-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">General photo — add your own</span>}
                </div>
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="flex items-center gap-2 font-semibold text-stone-900"><ActivityIcon icon={o.activity.icon} className="h-4 w-4 text-emerald-600" />{o.activity.name}</h3>
                    <Badge variant="outline" className={`rounded-full text-[10px] ${o.isActive ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-stone-50 text-stone-500"}`}>
                      {o.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <p className="text-sm text-stone-600 line-clamp-3">{o.description || o.activity.description || "No description yet."}</p>
                  <div className="mt-auto flex gap-2 pt-2">
                    <Button size="sm" variant="outline" className="flex-1 rounded-xl" onClick={() => setDialog({ mode: "edit", offering: o })}>
                      <Pencil className="mr-1.5 h-3.5 w-3.5" />Edit
                    </Button>
                    <Button size="sm" variant="outline" className="rounded-xl text-red-600 hover:bg-red-50" disabled={isPending} aria-label={`Remove ${o.activity.name}`}
                      onClick={async () => { if (await confirm({ title: `Remove ${o.activity.name} from ${spotName}?`, description: "It will no longer be listed as offered here.", confirmLabel: "Remove", tone: "danger" })) startTransition(async () => { await removeOfferingAction(o.id); router.refresh() }) }}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {dialog && (
        <OfferingDialog
          key={dialog.mode === "edit" ? dialog.offering.id : "add"}
          open
          onClose={() => setDialog(null)}
          spotId={spotId}
          spotName={spotName}
          available={available}
          editing={dialog.mode === "edit" ? dialog.offering : null}
        />
      )}
    </div>
  )
}
