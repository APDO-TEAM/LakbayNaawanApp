"use client"

import { usePathname } from "next/navigation"

/** The homepage is a single screen (#264): no footer below it. */
export function HideOnHome({ children }: { children: React.ReactNode }) {
  return usePathname() === "/" ? null : <>{children}</>
}
