"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { signIn } from "next-auth/react"
import { useForm } from "react-hook-form"
import { standardSchemaResolver as zodResolver } from "@hookform/resolvers/standard-schema"
import { Loader2, AlertCircle, Eye, EyeOff, ShieldCheck } from "lucide-react"
import { Logo } from "@/components/shared/logo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { loginSchema, type LoginInput } from "@/lib/validations/auth.schema"
import type { UserRole } from "@/types/user"

const ALLOWED_ADMIN_ROLES: UserRole[] = ["ADMIN", "MANAGER"]

export function AdminLoginForm({ notice }: { notice?: string } = {}) {
  const router = useRouter()
  const [showPassword, setShowPassword] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  })

  async function onSubmit(data: LoginInput) {
    setAuthError(null)

    const result = await signIn("credentials", {
      email: data.email,
      password: data.password,
      redirect: false,
    })

    if (result?.error) {
      setAuthError("Invalid email or password. Please try again.")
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

    const redirect = role === "ADMIN" ? "/admin" : "/manager"
    router.push(redirect)
    router.refresh()
  }

  return (
    <div className="w-full max-w-md mx-auto">
      <div className="bg-white/40 backdrop-blur-sm rounded-2xl border border-white/50 shadow-xl p-5 sm:p-8">
        <div className="flex flex-col items-center mb-8">
          <Logo className="mb-5" />
          <div className="flex items-center gap-2 mb-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
            </div>
            <h1 className="text-2xl font-bold text-stone-900 tracking-tight">
              Admin Portal
            </h1>
          </div>
          <p className="text-sm text-stone-500 text-center">
            Restricted to Tourism Admin and Manager accounts only
          </p>
        </div>

        {notice && !authError && (
          <div className="flex items-start gap-3 rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 mb-5">
            <ShieldCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
            <p className="text-sm text-emerald-800">{notice}</p>
          </div>
        )}

        {authError && (
          <div className="flex items-start gap-3 rounded-xl bg-red-50 border border-red-200 px-4 py-3 mb-5">
            <AlertCircle className="h-4 w-4 text-red-500 mt-0.5 shrink-0" />
            <p className="text-sm text-red-700">{authError}</p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="admin@naawan.gov.ph"
              autoComplete="email"
              aria-invalid={!!errors.email}
              className="bg-white/90"
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                placeholder="••••••••"
                autoComplete="current-password"
                className="pr-10 bg-white/90"
                aria-invalid={!!errors.password}
                {...register("password")}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white mt-2 h-10"
            size="lg"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </form>
      </div>

      <p className="text-center text-xs text-white/80 mt-4 drop-shadow">
        Unauthorized access attempts are logged and monitored.
      </p>
    </div>
  )
}
