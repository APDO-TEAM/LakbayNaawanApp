import type { Metadata } from "next"
import Link from "next/link"
import { Tag, Sparkles, Activity, ArrowRight, UtensilsCrossed } from "lucide-react"
import { PageHeader } from "@/components/shared/page-header"

export const metadata: Metadata = { title: "Settings" }

const SETTINGS_LINKS = [
  {
    href: "/admin/settings/categories",
    icon: Tag,
    label: "Categories",
    desc: "Manage tourist spot categories (Beach, Mountain, Heritage…)",
  },
  {
    href: "/admin/settings/amenities",
    icon: Sparkles,
    label: "Amenities",
    desc: "Manage amenity options (Parking, Restroom, Food Stalls…)",
  },
  {
    href: "/admin/settings/activities",
    icon: Activity,
    label: "Activities",
    desc: "Manage activity options (Swimming, Hiking, Photography…)",
  },
  {
    href: "/admin/settings/dining-tags",
    icon: UtensilsCrossed,
    label: "Dining Tags",
    desc: "Manage food-type & dietary categories (Seafood, Vegan-Friendly, Halal…)",
  },
]

export default function AdminSettingsPage() {
  return (
    <div>
      <PageHeader title="Settings" description="Manage platform configuration and reference data." />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {SETTINGS_LINKS.map(({ href, icon: Icon, label, desc }: (typeof SETTINGS_LINKS)[number]) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-4 rounded-2xl border border-stone-200 bg-white px-6 py-5 hover:border-emerald-300 hover:shadow-sm transition-all group"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-100 group-hover:bg-emerald-50 transition-colors shrink-0">
              <Icon className="h-5 w-5 text-stone-500 group-hover:text-emerald-600 transition-colors" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-stone-900">{label}</p>
              <p className="text-sm text-stone-500 truncate">{desc}</p>
            </div>
            <ArrowRight className="h-4 w-4 text-stone-400 group-hover:text-emerald-600 transition-colors shrink-0" />
          </Link>
        ))}
      </div>
    </div>
  )
}
