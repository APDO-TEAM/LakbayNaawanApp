"use client"

import { useState, useTransition } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AlertCircle, ArrowLeft, Loader2, MailCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { GlassPanel } from "../login/staff-auth-layout"
import { requestResetCodeAction, resetPasswordAction } from "./actions"

const FIELD = "h-12 rounded-full border-white/80 bg-white/60 px-5 text-base text-stone-900 placeholder:text-stone-600 focus-visible:bg-white/85"

/** Step 1: email → a 6-digit code by email. Step 2: the code and a new password. */
export function ForgotPasswordForm() {
  const router = useRouter()
  const [step, setStep] = useState<"email" | "code">("email")
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()

  function sendCode(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    start(async () => {
      const r = await requestResetCodeAction({ email })
      if (!r.success) { setError(r.error); return }
      setStep("code")
    })
  }

  function reset(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    start(async () => {
      const r = await resetPasswordAction({ email, code, newPassword: password, confirmPassword: confirm })
      if (!r.success) { setError(r.error); return }
      router.push("/admin/login?reset=1")
    })
  }

  return (
    <GlassPanel label="Reset your password">
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-900 sm:text-[13px]">Tourism Officer &amp; Establishment Manager Portal</p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-emerald-950 sm:text-4xl">Forgot password?</h1>
      <p className="mt-2 text-sm text-stone-800 sm:text-base">
        {step === "email"
          ? "Enter your account's email address and we'll send you a 6-digit code to reset your password."
          : <>If <strong>{email}</strong> belongs to a Tourism Officer or Establishment Manager account, a 6-digit code is on its way. It expires in 15 minutes.</>}
      </p>

      {step === "code" && !error && (
        <div role="status" className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3">
          <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p className="text-sm text-emerald-800">Check your email (and spam folder) for the code.</p>
        </div>
      )}
      {error && (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/95 px-4 py-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {step === "email" ? (
        <form onSubmit={sendCode} className="mt-6 space-y-4" aria-label="Send reset code">
          <div className="space-y-1.5">
            <Label htmlFor="reset-email" className="text-sm font-bold text-stone-900">Email address</Label>
            <Input id="reset-email" type="email" required autoComplete="email" placeholder="Enter your email address" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
          </div>
          <Button type="submit" disabled={pending || !email} className="h-12 w-full rounded-xl bg-[#0f6b1f] text-base font-bold text-white hover:bg-[#0b5418]">
            {pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending…</> : "Send Reset Code"}
          </Button>
        </form>
      ) : (
        <form onSubmit={reset} className="mt-6 space-y-4" aria-label="Set a new password">
          <div className="space-y-1.5">
            <Label htmlFor="reset-code" className="text-sm font-bold text-stone-900">6-digit code</Label>
            <Input id="reset-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="000000" value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} className={`${FIELD} tracking-[0.4em]`} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reset-password" className="text-sm font-bold text-stone-900">New password</Label>
            <Input id="reset-password" type="password" autoComplete="new-password" placeholder="At least 8 characters, a letter and a number" value={password} onChange={(e) => setPassword(e.target.value)} className={FIELD} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="reset-confirm" className="text-sm font-bold text-stone-900">Confirm new password</Label>
            <Input id="reset-confirm" type="password" autoComplete="new-password" placeholder="Enter it again" value={confirm} onChange={(e) => setConfirm(e.target.value)} className={FIELD} />
          </div>
          <Button type="submit" disabled={pending || code.length !== 6 || !password} className="h-12 w-full rounded-xl bg-[#0f6b1f] text-base font-bold text-white hover:bg-[#0b5418]">
            {pending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving…</> : "Reset Password"}
          </Button>
          <button type="button" onClick={() => { setStep("email"); setCode(""); setError(null) }} className="w-full text-sm font-medium text-emerald-800 underline underline-offset-2">
            Didn&apos;t get it? Send a new code
          </button>
        </form>
      )}

      <p className="mt-6 border-t border-white/80 pt-4 text-sm">
        <Link href="/admin/login" className="inline-flex items-center gap-1.5 font-medium text-emerald-900 hover:underline"><ArrowLeft className="h-4 w-4" />Back to Sign in</Link>
      </p>
    </GlassPanel>
  )
}
