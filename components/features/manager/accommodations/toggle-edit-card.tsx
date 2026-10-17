"use client"

import { useState, type ReactNode } from "react"
import { Pencil, X } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Read-only summary with an "Edit" button that swaps in the form (Revision Report v2 §6.9). */
export function ToggleEditCard({ title, icon, summary, form }: { title: string; icon: ReactNode; summary: ReactNode; form: ReactNode }) {
  const [editing, setEditing] = useState(false)
  return (
    <section aria-label={title} className="bg-white rounded-2xl border border-stone-200 p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 font-semibold text-stone-900">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">{icon}</span>{title}
        </h2>
        <Button size="sm" variant="outline" className="rounded-xl" onClick={() => setEditing((e) => !e)} aria-expanded={editing}>
          {editing ? <><X className="mr-1 h-3.5 w-3.5" />Close</> : <><Pencil className="mr-1 h-3.5 w-3.5" />Edit</>}
        </Button>
      </div>
      {editing ? form : summary}
    </section>
  )
}
