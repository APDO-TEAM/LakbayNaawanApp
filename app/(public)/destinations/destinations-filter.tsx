"use client"

import { useRouter, usePathname, useSearchParams } from "next/navigation"
import { useCallback } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

interface FilterItem {
  id: string
  name: string
  color?: string
}

interface PublicDestinationsFilterProps {
  categories: FilterItem[]
}

export function PublicDestinationsFilter({
  categories,
}: PublicDestinationsFilterProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const update = useCallback(
    (updates: Record<string, string | undefined>) => {
      const p = new URLSearchParams(searchParams.toString())
      Object.entries(updates).forEach(([k, v]) => {
        if (!v) p.delete(k)
        else p.set(k, v)
      })
      p.delete("page")
      router.push(`${pathname}?${p.toString()}`)
    },
    [router, pathname, searchParams]
  )

  const activeCategoryId = searchParams.get("categoryId")

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-stone-400" />
        <Input
          placeholder="Search destinations…"
          className="pl-9 rounded-xl"
          defaultValue={searchParams.get("search") ?? ""}
          onChange={(e) => update({ search: e.target.value || undefined })}
        />
      </div>

      {categories.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <Badge
            variant="outline"
            className={cn(
              "cursor-pointer rounded-full px-3 py-1 text-sm transition-colors",
              !activeCategoryId
                ? "bg-stone-900 text-white border-stone-900"
                : "hover:border-stone-400"
            )}
            onClick={() => update({ categoryId: undefined })}
          >
            All
          </Badge>
          {categories.map((cat) => (
            <Badge
              key={cat.id}
              variant="outline"
              className={cn(
                "cursor-pointer rounded-full px-3 py-1 text-sm transition-colors",
                activeCategoryId === cat.id
                  ? "text-white border-transparent"
                  : "hover:border-stone-400"
              )}
              style={
                activeCategoryId === cat.id
                  ? { backgroundColor: cat.color, borderColor: cat.color }
                  : {}
              }
              onClick={() =>
                update({
                  categoryId: activeCategoryId === cat.id ? undefined : cat.id,
                })
              }
            >
              {cat.name}
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}
