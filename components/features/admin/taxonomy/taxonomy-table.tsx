"use client"

import { useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { Plus, Pencil, Loader2, Power, PowerOff } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { useConfirm } from "@/components/shared/confirm-dialog"
import { saveTaxonomyAction, setTaxonomyActiveAction } from "@/lib/actions/taxonomy-actions"
import type { TaxonomyKind } from "@/lib/services/taxonomy.service"
import { SearchableSelect } from "@/components/shared/searchable-select"
import { OTHERS_OPTION, TAXONOMY_PRESETS } from "@/lib/constants/taxonomy-presets"
import { toast } from "@/components/shared/toast"

/** The same comparison as the server: ignores case, accents and extra spaces */
const key = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim()

export interface TaxonomyItem {
  id: string
  name: string
  isActive: boolean
  count: number
}

/**
 * Tourist Spot Categories, Amenities and Dining Tags (#336–#338). Add asks only for the name and whether it's
 * active; Edit only for the name (the slug is made automatically). Activate / Deactivate is a table action with
 * a confirmation, and nothing is ever deleted. A name that already exists is refused with a clear message.
 */
export function TaxonomyTable({ kind, title, singular, items, countLabel }: {
  kind: TaxonomyKind
  title: string
  /** e.g. "Category", "Amenity", "Dining Tag" */
  singular: string
  items: TaxonomyItem[]
  countLabel: string
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const [isPending, startTransition] = useTransition()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editItem, setEditItem] = useState<TaxonomyItem | null>(null)
  const [name, setName] = useState("")
  const [active, setActive] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  // #385: Add picks from commonly used names (searchable), or Others (Please Specify) for a custom one
  const [pick, setPick] = useState("")
  const taken = new Set(items.map((i) => key(i.name)))
  const presets = [...TAXONOMY_PRESETS[kind].filter((n) => !taken.has(key(n))), OTHERS_OPTION]
  const custom = pick === OTHERS_OPTION
  const plural = singular.toLowerCase().replace(/y$/, "ie") + "s" // categories, amenities, dining tags
  const content = useRef<HTMLDivElement>(null)

  function openCreate() {
    setEditItem(null); setName(""); setPick(""); setActive(true); setError(null); setDialogOpen(true)
  }
  function openEdit(item: TaxonomyItem) {
    setEditItem(item); setName(item.name); setError(null); setDialogOpen(true)
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!editItem && !pick) { setError(`Choose a ${singular.toLowerCase()} from the list, or Others (Please Specify).`); return }
    if (name.trim().length < 2) { setError("Please enter a name (at least 2 characters)."); return }
    // No duplicates (any letter case); the server checks again
    if (taken.has(key(name)) && key(name) !== key(editItem?.name ?? "")) { setError(`This ${singular.toLowerCase()} already exists. Please use a different name.`); return }
    startTransition(async () => {
      const result = await saveTaxonomyAction(kind, editItem?.id ?? null, editItem ? { name } : { name, isActive: active })
      if (!result.success) { toast.error(result.error); setError(result.error); return }
      toast.success(`${singular} ${editItem ? "updated" : "added"} successfully.`)
      setDialogOpen(false)
      router.refresh()
    })
  }

  async function toggle(item: TaxonomyItem) {
    const to = !item.isActive
    const ok = await confirm({
      title: `${to ? "Activate" : "Deactivate"} ${singular.toLowerCase()}?`,
      description: to
        ? `"${item.name}" will be available to choose again.`
        : `"${item.name}" will no longer be offered for new selections. Nothing is deleted, and you can activate it again later.`,
      confirmLabel: to ? "Activate" : "Deactivate",
      tone: to ? undefined : "danger",
    })
    if (!ok) return
    setBusyId(item.id)
    startTransition(async () => {
      const result = await setTaxonomyActiveAction(kind, item.id, to)
      setBusyId(null)
      if (!result.success) { toast.error(result.error); return }
      toast.success("Status updated successfully.")
      router.refresh()
    })
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
        <Button size="sm" className="rounded-xl bg-[#115C35] text-white hover:bg-[#0d4a2a]" onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />Add {singular}
        </Button>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
        {items.length === 0 ? (
          <EmptyState icon={Plus} title={`No ${title.toLowerCase()} yet`} description={`Add your first ${singular.toLowerCase()} to get started.`}
            actionLabel={`Add ${singular}`} onAction={openCreate} className="py-10" />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Name</TableHead>
                <TableHead>{countLabel}</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id} className="hover:bg-stone-50">
                  <TableCell className="font-medium text-stone-900">{item.name}</TableCell>
                  <TableCell className="text-sm text-stone-500">{item.count}</TableCell>
                  <TableCell>
                    {item.isActive
                      ? <Badge variant="outline" className="text-xs rounded-full bg-emerald-50 text-emerald-700 border-emerald-200">Active</Badge>
                      : <Badge variant="outline" className="text-xs rounded-full bg-stone-50 text-stone-500">Inactive</Badge>}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1.5">
                      <Button variant="outline" size="sm" className="h-8 rounded-lg" onClick={() => openEdit(item)} aria-label={`Edit ${item.name}`}>
                        <Pencil className="mr-1 h-3.5 w-3.5" />Edit
                      </Button>
                      <Button variant="outline" size="sm" disabled={busyId === item.id}
                        className={item.isActive ? "h-8 rounded-lg text-red-700 hover:bg-red-50" : "h-8 rounded-lg text-emerald-700 hover:bg-emerald-50"}
                        onClick={() => toggle(item)} aria-label={`${item.isActive ? "Deactivate" : "Activate"} ${item.name}`}>
                        {busyId === item.id ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : item.isActive ? <PowerOff className="mr-1 h-3.5 w-3.5" /> : <Power className="mr-1 h-3.5 w-3.5" />}
                        {item.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        {/* #402: the pop-up itself doesn't scroll, so the list isn't cut off and is the only thing that scrolls */}
        <DialogContent ref={content} className="gap-5 overflow-visible sm:max-w-lg sm:p-7 [@media(max-height:400px)]:overflow-y-auto"
          onOpenAutoFocus={(e) => { if (!editItem) { e.preventDefault(); content.current?.focus() } }} // the list opens only when asked
          onEscapeKeyDown={(e) => { if (document.activeElement?.matches('[role="combobox"][aria-expanded="true"]')) e.preventDefault() }} // Escape closes the list first
        >
          <DialogHeader>
            <DialogTitle className="text-xl">{editItem ? "Edit" : "Add"} {singular}</DialogTitle>
            <DialogDescription>{editItem ? `Change the ${singular.toLowerCase()} name.` : `Choose from the list, or choose ${OTHERS_OPTION} to type your own.`}</DialogDescription>
          </DialogHeader>
          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            {!editItem && (
              <div className="space-y-1.5">
                <Label htmlFor="t-pick">{singular}</Label>
                <SearchableSelect id="t-pick" label={singular} options={presets} value={pick} placeholder={`Search ${plural}...`} fitViewport
                  onChange={(v) => { setPick(v); setName(v === OTHERS_OPTION ? "" : v); setError(null) }} />
              </div>
            )}
            {(editItem || custom) && (
              <div className="space-y-1.5">
                <Label htmlFor="t-name">{editItem ? `${singular} Name` : "Please specify"}</Label>
                <Input id="t-name" className="h-11 rounded-xl" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={60} placeholder={editItem ? undefined : `Type the ${singular.toLowerCase()} name`} />
              </div>
            )}
            {!editItem && (
              <div className="flex items-center gap-2">
                <input id="t-active" type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} className="h-4 w-4 rounded accent-[#115C35]" />
                <Label htmlFor="t-active" className="cursor-pointer">Active</Label>
              </div>
            )}
            <div className="flex justify-end gap-3 border-t border-stone-100 pt-5">
              <Button type="button" variant="outline" className="min-w-28 rounded-xl max-sm:flex-1" onClick={() => setDialogOpen(false)} disabled={isPending}>Cancel</Button>
              <Button type="submit" disabled={isPending} className="min-w-28 rounded-xl bg-[#115C35] text-white hover:bg-[#0d4a2a] max-sm:flex-1">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
