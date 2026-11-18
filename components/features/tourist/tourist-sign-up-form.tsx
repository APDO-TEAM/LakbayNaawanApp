"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { AlertCircle, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { touristSignUpSchema, type TouristSignUpInput } from "@/lib/validations/tourist-account.schema"
import { signUpTouristAction, touristSignInAction } from "@/app/account/actions"

/** Create Account for tourists (#177); signs the new account in and opens the Dashboard. */
export function TouristSignUpForm({ callbackUrl }: { callbackUrl?: string } = {}) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const { register, handleSubmit, formState: { errors } } = useForm<TouristSignUpInput>({ resolver: zodResolver(touristSignUpSchema) })

  function onSubmit(data: TouristSignUpInput) {
    setError(null)
    startTransition(async () => {
      const r = await signUpTouristAction(data)
      if (!r.success) { setError(r.error); return }
      const s = await touristSignInAction({ email: data.email, password: data.password })
      if (!s.ok) { router.replace(`/account/sign-in?created=1${callbackUrl ? `&callbackUrl=${encodeURIComponent(callbackUrl)}` : ""}`); return }
      router.replace(callbackUrl ?? "/account")
      router.refresh()
    })
  }

  const field = (id: keyof TouristSignUpInput, label: string, type: string, autoComplete: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type={type} autoComplete={autoComplete} {...register(id)} />
      {errors[id] && <p className="text-xs text-red-600">{errors[id]?.message}</p>}
    </div>
  )

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate aria-label="Create Account" className="space-y-4">
      {error && <p role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{error}</p>}
      {field("name", "Full Name", "text", "name")}
      {field("email", "Email", "email", "email")}
      {field("password", "Password", "password", "new-password")}
      <p className="-mt-2 text-xs text-stone-500">At least 8 characters, with a letter and a number.</p>
      {field("confirmPassword", "Confirm Password", "password", "new-password")}
      <Button type="submit" disabled={isPending} className="h-11 w-full rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
        {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating account…</> : "Create Account"}
      </Button>
    </form>
  )
}
