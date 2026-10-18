"use client"

import Link from "next/link"
import { MoreVertical, Settings2, ExternalLink, FileText, Link2 } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

/** The ⋮ menu on a My Establishments row (Revision Report v2 §3.1 concept). */
export function RowMenu({ name, manageHref, publicHref, applicationHref }: { name: string; manageHref?: string; publicHref?: string; applicationHref?: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`More options for ${name}`} className="flex h-10 w-10 items-center justify-center rounded-lg border border-stone-200 text-stone-600 hover:bg-stone-50">
          <MoreVertical className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {manageHref && <DropdownMenuItem asChild><Link href={manageHref}><Settings2 className="mr-2 h-4 w-4" />Manage</Link></DropdownMenuItem>}
        {publicHref && <DropdownMenuItem asChild><Link href={publicHref} target="_blank"><ExternalLink className="mr-2 h-4 w-4" />View Public Page</Link></DropdownMenuItem>}
        {publicHref && (
          <DropdownMenuItem onClick={() => navigator.clipboard.writeText(`${window.location.origin}${publicHref}`)}>
            <Link2 className="mr-2 h-4 w-4" />Copy Public Link
          </DropdownMenuItem>
        )}
        {applicationHref && <DropdownMenuItem asChild><Link href={applicationHref}><FileText className="mr-2 h-4 w-4" />View Application</Link></DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
