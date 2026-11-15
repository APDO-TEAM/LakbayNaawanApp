"use client"

import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { CheckCircle2, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { touristProfileSchema, type TouristProfileInput } from "@/lib/validations/tourist-account.schema"
import { updateTouristProfileAction } from "@/app/account/actions"

/** My Profile: personal information (#177 §10). */
export function TouristProfileForm({ defaults }: { defaults: { name: string; phone: string } }) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { register, handleSubmit, formState: { errors } } = useForm<TouristProfileInput>({ resolver: zodResolver(touristProfileSchema) as any, defaultValues: defaults })

  function onSubmit(data: TouristProfileInput) {
    setError(null)
    setDone(false)
    startTransition(async () => {
      const r = await updateTouristProfileAction(data)
      if (!r.success) { setError(r.error); return }
      setDone(true)
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate aria-label="Personal information" className="space-y-4">
      {done && <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"><CheckCircle2 className="h-4 w-4" />Profile updated.</p>}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      <div className="space-y-1.5">
        <Label htmlFor="name">Full Name</Label>
        <Input id="name" autoComplete="name" {...register("name")} />
        {errors.name && <p className="text-xs text-red-600">{errors.name.message}</p>}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="phone">Contact Number</Label>
        <Input id="phone" type="tel" autoComplete="tel" placeholder="e.g. 0912 345 6789" {...register("phone")} />
        {errors.phone && <p className="text-xs text-red-600">{errors.phone.message}</p>}
      </div>
      <Button type="submit" disabled={isPending} className="rounded-xl bg-emerald-700 text-white hover:bg-emerald-800">
        {isPending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : "Save Changes"}
      </Button>
    </form>
  )
}
