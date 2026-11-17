"use client"

import { touristSignInAction } from "@/app/account/actions"
import { useState } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { touristSignInSchema, type TouristSignInInput } from "@/lib/validations/tourist-account.schema"

/** Signs in Tourist Accounts only; Admin and Manager accounts use the Admin Portal (#177). */
export function TouristSignInForm({ callbackUrl, notice }: { callbackUrl?: string; notice?: string }) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<TouristSignInInput>({ resolver: zodResolver(touristSignInSchema) })
  // Stays true until the next page opens, so Sign In can't be clicked again meanwhile (#206)
  const [redirecting, setRedirecting] = useState(false)
  const busy = isSubmitting || redirecting

  async function onSubmit(data: TouristSignInInput) {
    setError(null)
    const result = await touristSignInAction({ email: data.email, password: data.password })
    if (!result.ok) {
      setError(result.error)
      return
    }
    // Back to the account, or to the planner when signing in to make another plan (#162)
    const to = callbackUrl && /^\/(account|itinerary)(\/|\?|$)/.test(callbackUrl) ? callbackUrl : "/account"
    setRedirecting(true)
    router.replace(to)
    router.refresh()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate aria-label="Sign in" className="space-y-4">
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}
      {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
      <div className="space-y-1.5">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" autoComplete="email" {...register("email")} />
        {errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="password">Password</Label>
        <Input id="password" type="password" autoComplete="current-password" {...register("password")} />
        {errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}
      </div>
      <Button type="submit" disabled={busy} aria-busy={busy} className="h-11 w-full rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
        {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in…</> : "Sign In"}
      </Button>
    </form>
  )
}
