import type { Metadata } from "next"
import { RegisterForm } from "./register-form"

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create your LakbayNaawan account and start exploring Naawan tourism.",
}

export default function RegisterPage() {
  return (
    <div className="relative min-h-screen flex items-center justify-center px-4 py-12">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: "url('/naawan-cover.png')" }}
      />
      <div className="absolute inset-0 bg-black/50" />
      <div className="relative z-10 w-full">
        <RegisterForm />
      </div>
    </div>
  )
}
