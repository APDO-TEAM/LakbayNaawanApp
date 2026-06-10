import type { Metadata } from "next"
import { LoginForm } from "./login-form"

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your LakbayNaawan account.",
}

export default function LoginPage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12 sm:py-16">
      {/* Cover background */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/naawan-cover.png')" }}
      />
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative z-10 w-full flex flex-col items-center justify-center">
        <LoginForm />
      </div>
    </div>
  )
}
