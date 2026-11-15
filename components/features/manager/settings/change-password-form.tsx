"use client"

import { useState, useTransition } from "react"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/validations/account.schema"
import { changePasswordAction } from "@/app/manager/settings/actions"

type PasswordAction = (data: ChangePasswordInput) => Promise<{ success: true } | { success: false; error: string }>

/** Manager Settings and the Tourist Account's My Profile share this form (#177). */
export function ChangePasswordForm({ action = changePasswordAction as PasswordAction }: { action?: PasswordAction } = {}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const { register, handleSubmit, reset, formState: { errors } } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
  })

  function onSubmit(data: ChangePasswordInput) {
    setError(null)
    setDone(false)
    startTransition(async () => {
      const result = await action(data)
      if (!result.success) {
        setError(result.error)
        return
      }
      reset({ currentPassword: "", newPassword: "", confirmPassword: "" })
      setDone(true)
    })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-3" noValidate aria-label="Change password">
      <p className="text-sm font-semibold text-stone-900">Change Password</p>
      {done && (
        <p className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Password updated. Use your new password next time you sign in.
        </p>
      )}
      {error && (
        <p className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="currentPassword">Current password</Label>
        <Input id="currentPassword" type="password" autoComplete="current-password" {...register("currentPassword")} />
        {errors.currentPassword && <p className="text-xs text-red-600">{errors.currentPassword.message}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="newPassword">New password</Label>
          <Input id="newPassword" type="password" autoComplete="new-password" {...register("newPassword")} />
          {errors.newPassword && <p className="text-xs text-red-600">{errors.newPassword.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <Input id="confirmPassword" type="password" autoComplete="new-password" {...register("confirmPassword")} />
          {errors.confirmPassword && <p className="text-xs text-red-600">{errors.confirmPassword.message}</p>}
        </div>
      </div>
      <p className="text-xs text-stone-400">At least 8 characters, with a letter and a number.</p>
      <Button type="submit" disabled={isPending} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update Password"}
      </Button>
    </form>
  )
}
