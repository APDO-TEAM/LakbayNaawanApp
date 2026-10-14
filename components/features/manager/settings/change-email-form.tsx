"use client"

import { useState, useTransition } from "react"
import { Loader2, AlertCircle, MailCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { requestEmailChangeAction, confirmEmailChangeAction } from "@/app/manager/settings/actions"

/** Two steps: (1) new email + current password → code sent to the new email, (2) enter the code. */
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
    <div className="space-y-3" aria-label="Change email">
      <p className="text-sm font-semibold text-stone-900">Change Login Email</p>
      <p className="text-xs text-stone-500">Current: <span className="font-medium text-stone-700">{currentEmail}</span></p>
      {error && (
        <p className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" /> {error}
        </p>
      )}

      {step === "request" ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="newEmail">New email</Label>
              <Input id="newEmail" type="email" autoComplete="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="emailCurrentPassword">Current password</Label>
              <Input id="emailCurrentPassword" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
            </div>
          </div>
          <Button type="button" onClick={requestCode} disabled={isPending || !newEmail || !currentPassword} className="rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white">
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
