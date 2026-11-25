"use client"

import { useState, useTransition } from "react"
import { useForm, useWatch } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, CheckCircle2, Circle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"
import { changePasswordSchema, type ChangePasswordInput } from "@/lib/validations/account.schema"
import { changePasswordAction } from "@/app/manager/(protected)/settings/actions"
import { cn } from "@/lib/utils"

type PasswordAction = (data: ChangePasswordInput) => Promise<{ success: true } | { success: false; error: string }>

/** Admin and Manager Security Settings (#280): every field has Show/Hide password; the requirements are shown and checked as you type. */
export function ChangePasswordForm({ action = changePasswordAction as PasswordAction, submitLabel = "Update Password", currentLabel = "Current password" }: { action?: PasswordAction; submitLabel?: string; currentLabel?: string } = {}) {
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const { register, handleSubmit, reset, control, formState: { errors } } = useForm<ChangePasswordInput>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  })
  const [newPassword, confirmPassword] = useWatch({ control, name: ["newPassword", "confirmPassword"] })
  const rules = [
    { label: "At least 8 characters", ok: (newPassword ?? "").length >= 8 },
    { label: "A letter", ok: /[A-Za-z]/.test(newPassword ?? "") },
    { label: "A number", ok: /[0-9]/.test(newPassword ?? "") },
    { label: "Both new passwords match", ok: !!newPassword && newPassword === confirmPassword },
  ]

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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate aria-label="Change password">
      {done && (
        <p role="status" className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" /> Password updated. Use your new password next time you sign in.
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="currentPassword">{currentLabel}</Label>
        <PasswordInput id="currentPassword" autoComplete="current-password" placeholder="Enter your current password" className="h-11"
          aria-invalid={!!errors.currentPassword} {...register("currentPassword")} />
        {errors.currentPassword && <p className="text-xs text-red-600">{errors.currentPassword.message}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label htmlFor="newPassword">New password</Label>
          <PasswordInput id="newPassword" autoComplete="new-password" placeholder="Enter a new password" className="h-11"
            aria-invalid={!!errors.newPassword} aria-describedby="password-rules" {...register("newPassword")} />
          {errors.newPassword && <p className="text-xs text-red-600">{errors.newPassword.message}</p>}
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="confirmPassword">Confirm new password</Label>
          <PasswordInput id="confirmPassword" autoComplete="new-password" placeholder="Re-enter your new password" className="h-11"
            aria-invalid={!!errors.confirmPassword} {...register("confirmPassword")} />
          {errors.confirmPassword && <p className="text-xs text-red-600">{errors.confirmPassword.message}</p>}
        </div>
      </div>
      <ul id="password-rules" aria-label="Password requirements" className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
        {rules.map((r) => (
          <li key={r.label} data-met={r.ok} className={cn("flex items-center gap-1.5 text-xs", r.ok ? "text-emerald-700" : "text-stone-500")}>
            {r.ok ? <CheckCircle2 aria-hidden className="h-3.5 w-3.5" /> : <Circle aria-hidden className="h-3.5 w-3.5" />}
            {r.label}<span className="sr-only">{r.ok ? " (met)" : " (not met)"}</span>
          </li>
        ))}
      </ul>
      <Button type="submit" disabled={isPending} className="h-11 rounded-xl bg-emerald-700 px-6 font-semibold hover:bg-emerald-800 text-white">
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : submitLabel}
      </Button>
    </form>
  )
}
