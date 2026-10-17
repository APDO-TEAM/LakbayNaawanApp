"use client"

import Link from "next/link"
import { ChevronDown, Plus, MapPin, UtensilsCrossed, Hotel } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

const TYPES = [
  { type: "tourist-spot", label: "Tourist Spot", icon: MapPin, color: "text-emerald-600" },
  { type: "dining", label: "Dining Establishment", icon: UtensilsCrossed, color: "text-orange-500" },
  { type: "accommodation", label: "Accommodation", icon: Hotel, color: "text-indigo-600" },
] as const

/** "+ Add Establishment ▾" → pick a type → the existing application form (Revision Report v2 §3.3). */
export function AddEstablishmentMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
          <Plus className="mr-1.5 h-4 w-4" />Add Establishment<ChevronDown className="ml-1.5 h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {TYPES.map((t) => (
          <DropdownMenuItem key={t.type} asChild>
            <Link href={`/manager/establishments/new?type=${t.type}`} className="flex items-center gap-2">
              <t.icon className={`h-4 w-4 ${t.color}`} />{t.label}
            </Link>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
