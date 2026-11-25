"use client"

import { useState, useTransition } from "react"
import { Loader2, AlertCircle, MailCheck, Lock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { PasswordInput } from "@/components/ui/password-input"
import { requestEmailChangeAction, confirmEmailChangeAction } from "@/app/manager/(protected)/settings/actions"

/** Security Settings (#280). Two steps: (1) new email + current password → code sent to the new email, (2) enter the code. */
export function ChangeEmailForm({ currentEmail }: { currentEmail: string }) {
  const [isPending, startTransition] = useTransition()
  const [step, setStep] = useState<"request" | "verify">("request")
  const [newEmail, setNewEmail] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [devNote, setDevNote] = useState(false)

  function requestCode() {
    setError(null)
    startTransition(async () => {
      const result = await requestEmailChangeAction({ newEmail, currentPassword })
      if (!result.success) {
        setError(result.error)
        return
      }
      setDevNote(result.data.emailStatus === "not-configured")
      setCurrentPassword("")
      setStep("verify")
    })
  }

  function confirm() {
    setError(null)
    startTransition(async () => {
      // On success the action signs out and redirects to the login page.
      const result = await confirmEmailChangeAction({ newEmail, code })
      if (result && !result.success) setError(result.error)
    })
  }

  return (
    <div className="space-y-4" role="group" aria-label="Change email">
      <div className="space-y-1.5">
        <Label htmlFor="currentEmail">Current email</Label>
        <div className="relative">
          <Input id="currentEmail" type="email" value={currentEmail} readOnly aria-readonly className="h-11 bg-stone-100 pr-11 text-stone-700 focus-visible:ring-0" />
          <Lock aria-hidden className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
        </div>
      </div>
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}

      {step === "request" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="newEmail">New email</Label>
              {/* Empty until typed, and never filled in by the browser (#280) */}
              <Input id="newEmail" name="new-login-email" type="email" autoComplete="off" placeholder="Enter your new email" className="h-11" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emailCurrentPassword">Current password</Label>
              <PasswordInput id="emailCurrentPassword" name="email-change-password" autoComplete="new-password" placeholder="Enter your current password" className="h-11" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </div>
          </div>
          <p className="text-xs text-stone-500">A verification code will be sent to your new email.</p>
          <Button type="button" onClick={requestCode} disabled={isPending || !newEmail || !currentPassword} className="h-11 rounded-xl bg-emerald-700 px-6 font-semibold hover:bg-emerald-800 text-white">
            {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send Verification Code"}
          </Button>
        </>
      ) : (
        <>
          <p className="flex items-start gap-2 rounded-xl bg-sky-50 border border-sky-200 px-3 py-2 text-sm text-sky-800">
            <MailCheck className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              We sent a 6-digit code to <strong>{newEmail}</strong>. It expires in 10 minutes.
              {devNote && " (Development: email isn't configured — the code is in the server log.)"}
            </span>
          </p>
          <div className="space-y-1.5 max-w-xs">
            <Label htmlFor="emailCode">Verification code</Label>
            <Input id="emailCode" inputMode="numeric" maxLength={6} autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={confirm} disabled={isPending || code.length !== 6} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
              {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm New Email"}
            </Button>
            <Button type="button" variant="outline" className="rounded-xl" disabled={isPending} onClick={() => { setStep("request"); setCode(""); setError(null) }}>
              Back
            </Button>
          </div>
          <p className="text-xs text-stone-400">After confirming you&apos;ll be signed out — sign in again with the new email.</p>
        </>
      )}
    </div>
  )
}
