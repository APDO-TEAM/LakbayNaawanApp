"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"

/**
 * The homepage is one screen (#264): scrolling down past it (mouse wheel, trackpad, swipe up, or the
 * Down / Page Down / Space keys) opens the Itinerary page instead of more homepage content. Nothing
 * happens while a pop-up or the search list is open, or before the page bottom on very short screens.
 */
export function ScrollToItinerary() {
  const router = useRouter()
  const gone = useRef(false)

  useEffect(() => {
    router.prefetch("/itinerary")
    const atBottom = () => window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4
    const busy = (t: EventTarget | null) =>
      !!document.querySelector('[role="dialog"]') || (t instanceof Element && !!t.closest('[role="listbox"], input, textarea, select'))
    const go = () => { if (!gone.current) { gone.current = true; router.push("/itinerary") } }

    const onWheel = (e: WheelEvent) => { if (e.deltaY > 20 && atBottom() && !busy(e.target)) go() }
    let startY: number | null = null
    const onTouchStart = (e: TouchEvent) => { startY = busy(e.target) ? null : e.touches[0].clientY }
    const onTouchEnd = (e: TouchEvent) => {
      if (startY != null && startY - e.changedTouches[0].clientY > 60 && atBottom()) go()
      startY = null
    }
    const onKey = (e: KeyboardEvent) => { if (["ArrowDown", "PageDown", " "].includes(e.key) && atBottom() && !busy(e.target)) go() }

    window.addEventListener("wheel", onWheel, { passive: true })
    window.addEventListener("touchstart", onTouchStart, { passive: true })
    window.addEventListener("touchend", onTouchEnd, { passive: true })
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("touchstart", onTouchStart)
      window.removeEventListener("touchend", onTouchEnd)
      window.removeEventListener("keydown", onKey)
    }
  }, [router])

  return null
}
