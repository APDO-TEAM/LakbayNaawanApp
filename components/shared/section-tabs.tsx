"use client"

import { useEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

/**
 * Text-only section tabs shared by the public detail pages (Revision Report v3 §3.3):
 * rounded rectangles, active solid green, inactive white with a light green border.
 * The tab of the section in view stays highlighted while scrolling.
 */
export function SectionTabs({ label, tabs }: { label: string; tabs: { href: string; label: string }[] }) {
  const [active, setActive] = useState(tabs[0]?.href)
  // A clicked tab wins over the scroll spy while the page scrolls to it
  const clickedAt = useRef(0)

  useEffect(() => {
    const sections = tabs.map((t) => document.getElementById(t.href.slice(1))).filter((el): el is HTMLElement => !!el)
    const observer = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (top && Date.now() - clickedAt.current > 1500) setActive(`#${top.target.id}`)
      },
      { rootMargin: "-140px 0px -55% 0px" }
    )
    sections.forEach((s) => observer.observe(s))
    return () => observer.disconnect()
  }, [tabs])

  return (
    <nav aria-label={label} className="sticky top-16 z-20 border-b border-stone-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-3 sm:px-6 lg:justify-center lg:px-8">
        {tabs.map((t) => (
          <a key={t.href} href={t.href} onClick={() => { clickedAt.current = Date.now(); setActive(t.href) }} aria-current={active === t.href ? "true" : undefined}
            className={cn(
              "inline-flex h-10 min-w-32 shrink-0 items-center justify-center rounded-xl border px-5 text-sm font-semibold transition-colors",
              active === t.href
                ? "border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/30"
                : "border-emerald-200 bg-white text-stone-800 hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800"
            )}>
            {t.label}
          </a>
        ))}
      </div>
    </nav>
  )
}
