"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { format } from "date-fns"
import { CalendarDays, ChevronDown, Search } from "lucide-react"
import { Calendar } from "@/components/ui/calendar"
import { Popover, PopoverAnchor, PopoverContent } from "@/components/ui/popover"

const WHEN = [["", "All Dates"], ["upcoming", "Upcoming"], ["month", "This Month"], ["custom", "Custom Date"]] as const

/**
 * Events search (#315): results follow the search as you type (no Search button) and the date filter on the
 * right of the search bar — All Dates, Upcoming, This Month or Custom Date, a single-date calendar with Clear
 * and Apply that appears only for Custom Date. The category chips keep working with both.
 */
export function EventsSearch() {
  const router = useRouter()
  const pathname = usePathname()
  const params = useSearchParams()
  const [q, setQ] = useState(params.get("q") ?? "")
  const applied = useRef(params.get("q") ?? "")
  const on = params.get("on") ?? ""
  const when = on ? "custom" : params.get("when") ?? ""
  const [calOpen, setCalOpen] = useState(false)
  const [picked, setPicked] = useState<Date | undefined>(on ? new Date(`${on}T00:00:00`) : undefined)

  const go = (patch: Record<string, string>) => {
    const p = new URLSearchParams(params.toString())
    for (const [k, v] of Object.entries(patch)) { if (v) p.set(k, v); else p.delete(k) }
    router.replace(p.size ? `${pathname}?${p}` : pathname, { scroll: false })
  }
  useEffect(() => {
    if (q.trim() === applied.current.trim()) return
    const t = setTimeout(() => { applied.current = q.trim(); go({ q: q.trim() }) }, 350)
    return () => clearTimeout(t)
  })

  function chooseWhen(v: string) {
    if (v === "custom") { setCalOpen(true); return }
    setCalOpen(false)
    go({ when: v, on: "" })
  }

  return (
    <form role="search" aria-label="Find events" onSubmit={(e) => { e.preventDefault(); applied.current = q.trim(); go({ q: q.trim() }) }}
      className="flex h-12 w-full items-center rounded-full bg-white pl-4 pr-1.5 shadow-lg">
      <Search aria-hidden className="h-4 w-4 shrink-0 text-stone-400" />
      <input value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search events" placeholder="Search events, festivals, or activities…"
        className="h-full min-w-0 flex-1 bg-transparent px-3 text-sm text-stone-900 outline-none" />
      <Popover open={calOpen} onOpenChange={setCalOpen}>
        {/* #362: the menu only anchors the calendar; it opens for Custom Date alone */}
        <PopoverAnchor asChild>
          <span className="relative flex h-9 shrink-0 items-center border-l border-stone-200 pl-2">
            {when === "custom"
              // A custom date is set: its calendar icon reopens the calendar to change it
              ? <button type="button" aria-label="Change date" onClick={() => setCalOpen(true)} className="absolute left-2 z-10 rounded-full p-1 text-emerald-700 hover:bg-emerald-50"><CalendarDays className="h-4 w-4" /></button>
              : <CalendarDays aria-hidden className="pointer-events-none absolute left-3 h-4 w-4 text-emerald-700" />}
            <select aria-label="Date" value={when} onChange={(e) => chooseWhen(e.target.value)}
              className="h-9 cursor-pointer appearance-none rounded-full bg-transparent pl-7 pr-7 text-sm font-semibold text-stone-800 outline-none">
              {WHEN.map(([v, l]) => <option key={v} value={v}>{v === "custom" && on ? format(new Date(`${on}T00:00:00`), "MMM d, yyyy") : l}</option>)}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-2 h-4 w-4 text-stone-500" />
          </span>
        </PopoverAnchor>
        <PopoverContent align="end" className="w-auto p-2" aria-label="Choose a date">
          <Calendar mode="single" selected={picked} onSelect={setPicked} autoFocus />
          <div className="flex justify-end gap-2 border-t border-stone-100 px-2 pt-2">
            <button type="button" onClick={() => { setPicked(undefined); setCalOpen(false); go({ on: "", when: "" }) }}
              className="rounded-lg border border-stone-200 px-3 py-1.5 text-sm font-semibold text-stone-700 hover:bg-stone-50">Clear</button>
            <button type="button" disabled={!picked} onClick={() => { if (picked) { setCalOpen(false); go({ on: format(picked, "yyyy-MM-dd"), when: "" }) } }}
              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">Apply</button>
          </div>
        </PopoverContent>
      </Popover>
    </form>
  )
}
