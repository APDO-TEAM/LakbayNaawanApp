import type { Metadata } from "next"
import { Building2 } from "lucide-react"
import { RegisterForm } from "@/components/features/register/register-form"
import { getCategories } from "@/lib/services/categories.service"
import { getAmenities } from "@/lib/services/amenities.service"
import { getActivities } from "@/lib/services/activities.service"
import { getDiningTags } from "@/lib/services/dining-tags.service"

export const metadata: Metadata = {
  title: "Register Your Establishment",
  description: "Register your destination, dining place, or accommodation with the Naawan Tourism Office.",
}

export default async function RegisterPage() {
  // These power the type-specific pickers (category/amenities/activities/
  // dietary tags) in the form below — the same lookup lists the Admin
  // create-forms use, loaded here since RegisterForm is a client component.
  const [categories, amenities, activities, diningTags] = await Promise.all([
    getCategories(),
    getAmenities(),
    getActivities(),
    getDiningTags(),
  ])

  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-white border-b border-stone-100">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center gap-3 mb-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100">
              <Building2 className="h-5 w-5 text-emerald-600" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 tracking-tight">
              Register Your Establishment
            </h1>
          </div>
          <p className="text-base text-stone-600 mt-2">
            List your destination, dining place, or accommodation on LakbayNaawan. The Naawan Tourism Office
            reviews every application — including an inspection where applicable — before it goes live.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10">
        <RegisterForm
          categories={categories.map((c) => ({ id: c.id, name: c.name }))}
          amenities={amenities.map((a) => ({ id: a.id, name: a.name }))}
          activities={activities.map((a) => ({ id: a.id, name: a.name }))}
          diningTags={diningTags.map((t) => ({ id: t.id, name: t.name }))}
        />
      </div>
    </div>
  )
}
