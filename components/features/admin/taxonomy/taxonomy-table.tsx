"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { z } from "zod"
import { Plus, Pencil, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { EmptyState } from "@/components/shared/empty-state"
import { slugify } from "@/lib/utils/format"

const itemSchema = z.object({
  name: z.string().min(2, "Name is required"),
  slug: z.string().min(2, "Slug is required").regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers, hyphens only"),
  icon: z.string().optional(),
  isActive: z.boolean().default(true),
})
type ItemForm = z.infer<typeof itemSchema>

interface TaxonomyItem {
  id: string
  name: string
  slug: string
  icon: string | null
  isActive: boolean
  _count?: Record<string, number>
}

interface TaxonomyTableProps {
  title: string
  items: TaxonomyItem[]
  onSave: (id: string | null, data: ItemForm) => Promise<{ success: boolean; error?: string }>
  countKey?: string
  countLabel?: string
}

export function TaxonomyTable({ title, items, onSave, countKey = "spots", countLabel = "Spots" }: TaxonomyTableProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editItem, setEditItem] = useState<TaxonomyItem | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(itemSchema),
    defaultValues: { isActive: true },
  })

  function openCreate() {
    setEditItem(null)
    reset({ name: "", slug: "", icon: "", isActive: true })
    setServerError(null)
    setDialogOpen(true)
  }

  function openEdit(item: TaxonomyItem) {
    setEditItem(item)
    reset({ name: item.name, slug: item.slug, icon: item.icon ?? "", isActive: item.isActive })
    setServerError(null)
    setDialogOpen(true)
  }

  function onNameBlur() {
    if (!editItem) setValue("slug", slugify(watch("name")))
  }

  function onSubmit(data: ItemForm) {
    setServerError(null)
    startTransition(async () => {
      const result = await onSave(editItem?.id ?? null, data)
      if (!result.success) {
        setServerError(result.error ?? "Something went wrong")
        return
      }
      setDialogOpen(false)
      router.refresh()
    })
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-stone-900">{title}</h2>
        <Button size="sm" className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white" onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add
        </Button>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
        {items.length === 0 ? (
          <EmptyState
            icon={Plus}
            title={`No ${title.toLowerCase()} yet`}
            description={`Add your first ${title.toLowerCase().slice(0, -1)} to get started.`}
            actionLabel={`Add ${title.slice(0, -1)}`}
            onAction={openCreate}
            className="py-10"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-stone-50 hover:bg-stone-50">
                <TableHead>Name</TableHead>
                <TableHead className="hidden sm:table-cell">Slug</TableHead>
                <TableHead className="hidden md:table-cell">{countLabel}</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item: TaxonomyItem) => (
                <TableRow key={item.id} className="hover:bg-stone-50">
                  <TableCell className="font-medium text-stone-900">{item.name}</TableCell>
                  <TableCell className="hidden sm:table-cell text-xs text-stone-500">{item.slug}</TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-stone-500">
                    {item._count?.[countKey] ?? 0}
                  </TableCell>
                  <TableCell>
                    {item.isActive ? (
                      <Badge variant="outline" className="text-xs rounded-full bg-emerald-50 text-emerald-700 border-emerald-200">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-xs rounded-full bg-stone-50 text-stone-500">
                        Inactive
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(item)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{editItem ? "Edit" : "Add"} {title.slice(0, -1)}</DialogTitle>
          </DialogHeader>

          {serverError && (
            <p className="text-sm text-red-600">{serverError}</p>
          )}

          <form onSubmit={handleSubmit(onSubmit as unknown as Parameters<typeof handleSubmit>[0])} className="space-y-3" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="t-name">Name</Label>
              <Input
                id="t-name"
                {...register("name")}
                onBlur={onNameBlur}
              />
              {errors.name && <p className="text-xs text-red-600">{errors.name.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-slug">Slug</Label>
              <Input id="t-slug" {...register("slug")} />
              {errors.slug && <p className="text-xs text-red-600">{errors.slug.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-icon">Icon (Lucide name)</Label>
              <Input id="t-icon" placeholder="e.g. Waves" {...register("icon")} />
            </div>

            <div className="flex items-center gap-2">
              <input id="t-active" type="checkbox" {...register("isActive")} className="h-4 w-4 rounded" />
              <Label htmlFor="t-active" className="cursor-pointer">Active</Label>
            </div>

            <div className="flex gap-2 pt-2">
              <Button type="button" variant="outline" className="flex-1 rounded-xl" onClick={() => setDialogOpen(false)} disabled={isPending}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending} className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
                {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
