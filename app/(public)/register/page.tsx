import type { Metadata } from "next"
import { Building2 } from "lucide-react"
import { RegisterForm } from "@/components/features/register/register-form"

export const metadata: Metadata = {
  title: "Register Your Establishment",
  description: "Register your destination, dining place, or accommodation with the Naawan Tourism Office.",
}

export default function RegisterPage() {
  return (
    <div className="min-h-screen bg-stone-50">
      <div className="bg-white border-b border-stone-100">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12">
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

      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-10">
        <RegisterForm />
      </div>
    </div>
  )
}
