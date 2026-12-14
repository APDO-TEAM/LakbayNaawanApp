"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import Link from "next/link"
import { Loader2, AlertCircle, Eye, EyeOff, ShieldCheck, Info } from "lucide-react"
import { GlassPanel } from "./staff-auth-layout"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { loginSchema, type LoginInput } from "@/lib/validations/auth.schema"
import type { UserRole } from "@/types/user"

const ALLOWED_ADMIN_ROLES: UserRole[] = ["ADMIN", "MANAGER"]
// The reference design's rounded fields over the glass (#191)
const FIELD = "h-12 rounded-full border-white/80 bg-white/60 px-5 text-base text-stone-900 placeholder:text-stone-600 focus-visible:bg-white/85"
// Remember Me keeps the email on this device for next time (#191)
const REMEMBER_KEY = "ln-staff-remember-email"

export function AdminLoginForm({ notice, portal = "staff" }: { notice?: string; portal?: "staff" | "manager" } = {}) {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [remember, setRemember] = useState(false)
  // Stays true until the dashboard opens, so Sign in can't be clicked again meanwhile (#206)
  const [redirecting, setRedirecting] = useState(false)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  })
  const busy = isSubmitting || redirecting

  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY)
      if (saved) { setValue("email", saved); setRemember(true) } // eslint-disable-line react-hooks/set-state-in-effect
    } catch { /* storage unavailable: nothing remembered */ }
  }, [setValue])

  async function onSubmit(data: LoginInput) {
    setAuthError(null)

    const result = await signIn("credentials", {
      email: data.email,
      password: data.password,
      redirect: false,
    })

    if (result?.error) {
      setAuthError(result.code === "too_many_attempts"
        ? "Too many wrong passwords for this account. Please wait 15 minutes, then try again."
        : "Invalid email or password. Please try again.")
      return
    }

    const res = await fetch("/api/auth/session")
    const session = await res.json()
    const role = session?.user?.role as UserRole | undefined

    if (!role || !ALLOWED_ADMIN_ROLES.includes(role)) {
      // Sign them out immediately — only Admin/Manager accounts are allowed here
      await fetch("/api/auth/signout", { method: "POST" })
      setAuthError(
        "Access denied. This portal is for Tourism Admin and Manager accounts only."
      )
      return
    }

    try {
      if (remember) localStorage.setItem(REMEMBER_KEY, data.email)
      else localStorage.removeItem(REMEMBER_KEY)
    } catch { /* storage unavailable */ }

    setRedirecting(true)
    const redirect = role === "ADMIN" ? "/admin" : "/manager"
    router.push(redirect)
    router.refresh()
  }

  return (
    <GlassPanel label="Staff sign in" footer={
      <p className="text-center text-xs text-white/85 mt-4 drop-shadow">Unauthorized access attempts are logged and monitored.</p>
    }>
      <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-emerald-900 sm:text-[13px]">{portal === "manager" ? "Establishment Manager Portal" : <>Tourism Officer &amp; Establishment Manager Portal</>}</p>
      <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-emerald-950 sm:text-5xl">Welcome back</h1>
      <p className="mt-2 text-sm text-stone-800 sm:text-base">Sign in to your account to manage tourism information, establishments, and visitor services.</p>

      {notice && !authError && (
        <div role="status" className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <p className="text-sm text-emerald-800">{notice}</p>
        </div>
      )}
      {authError && (
        <div role="alert" className="mt-5 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/95 px-4 py-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <p className="text-sm text-red-700">{authError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate aria-label="Sign in">
        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-sm font-bold text-stone-900">Email address</Label>
          <Input id="email" type="email" placeholder="Enter your email address" autoComplete="email" aria-invalid={!!errors.email}
            className={FIELD} {...register("email")} />
          {errors.email && <p className="text-xs font-medium text-red-700">{errors.email.message}</p>}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password" className="text-sm font-bold text-stone-900">Password</Label>
          <div className="relative">
            <Input id="password" type={showPassword ? "text" : "password"} placeholder="Enter your password" autoComplete="current-password"
              aria-invalid={!!errors.password} className={`${FIELD} pr-12`} {...register("password")} />
            <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-stone-600 hover:text-stone-900">
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
          {errors.password && <p className="text-xs font-medium text-red-700">{errors.password.message}</p>}
        </div>

        <div className="flex items-center justify-between gap-3 pt-1">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-stone-900">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
              className="h-5 w-5 rounded-md border-stone-400 accent-emerald-800" />
            Remember Me
          </label>
          <Link href="/admin/forgot-password" className="text-sm font-medium text-emerald-800 underline underline-offset-2 hover:text-emerald-950">Forgot password?</Link>
        </div>

        <Button type="submit" disabled={busy} aria-busy={busy} size="lg"
          className="h-12 w-full rounded-xl bg-[#0f6b1f] text-base font-bold text-white hover:bg-[#0b5418]">
          {busy ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in…</> : "Sign in"}
        </Button>
      </form>

      <p className="mt-6 flex items-center gap-2.5 border-t border-white/80 pt-4 text-sm text-stone-800">
        <Info className="h-5 w-5 shrink-0" />
        <span>Need help? <Link href="/contact" className="hover:underline">Contact the Naawan Tourism Office.</Link></span>
      </p>
    </GlassPanel>
  )
}
