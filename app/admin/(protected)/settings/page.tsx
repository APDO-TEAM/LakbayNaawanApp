import type { Metadata } from "next"
import Link from "next/link"
import { Tag, ArrowRight, UtensilsCrossed, BedDouble, SlidersHorizontal } from "lucide-react"

export const metadata: Metadata = { title: "System Configuration" }

// System Configuration (#299, Admin only): the platform's reference data
const LINKS = [
  { href: "/admin/settings/categories", icon: Tag, label: "Tourist Spot Categories", desc: "Beach, Mountain, Heritage…" },
  { href: "/admin/settings/amenities", icon: BedDouble, label: "Amenities", desc: "Parking, Restroom, Food Stalls…" },
  { href: "/admin/settings/dining-tags", icon: UtensilsCrossed, label: "Dining Tags", desc: "Seafood, Vegan-Friendly, Halal…" },
]

export default function SystemConfigurationPage() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><SlidersHorizontal className="h-7 w-7" /></span>
        <div>
          <h1 className="text-2xl font-bold text-stone-900 sm:text-3xl">System Configuration</h1>
          <p className="text-sm text-stone-500 sm:text-base">Manage platform reference data such as tourist spot categories, amenities, and dining tags.</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {LINKS.map(({ href, icon: Icon, label, desc }) => (
          <Link key={href} href={href}
            className="group flex items-center gap-4 rounded-2xl border border-stone-200 bg-white px-5 py-5 shadow-sm transition-all hover:border-emerald-300 hover:shadow-md">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700"><Icon className="h-7 w-7" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-lg font-bold text-stone-900">{label}</span>
              <span className="block truncate text-sm text-stone-500">{desc}</span>
            </span>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600 group-hover:bg-emerald-50 group-hover:text-emerald-700"><ArrowRight className="h-4 w-4" /></span>
          </Link>
        ))}
      </div>
    </div>
  )
}
