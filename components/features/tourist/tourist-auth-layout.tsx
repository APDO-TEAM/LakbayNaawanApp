import Image from "next/image"
import Link from "next/link"
import { Logo } from "@/components/shared/logo"

/** Shared frame of the Tourist Account sign-in and Create Account pages (#177). */
export function TouristAuthLayout({ title, subtitle, children, footer }: { title: string; subtitle: string; children: React.ReactNode; footer: React.ReactNode }) {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <Image src="/itinerary-sunset.jpg" alt="" fill priority sizes="100vw" className="scale-105 object-cover blur-[4px]" />
      <div className="absolute inset-0 bg-black/20" />
      <main id="main-content" className="relative z-10 w-full max-w-md rounded-3xl bg-white/95 p-6 shadow-2xl backdrop-blur sm:p-8">
        <div className="mb-6 flex flex-col items-center text-center">
          <Logo />
          <span className="mt-2 rounded-full bg-emerald-700 px-3 py-0.5 text-xs font-semibold text-white">Tourist Account</span>
          <h1 className="mt-4 text-2xl font-bold text-stone-900">{title}</h1>
          <p className="mt-1 text-sm text-stone-500">{subtitle}</p>
        </div>
        {children}
        <div className="mt-6 space-y-2 text-center text-sm text-stone-600">
          {footer}
          <p><Link href="/" className="text-stone-500 hover:text-stone-800 hover:underline">Continue browsing without an account</Link></p>
        </div>
      </main>
    </div>
  )
}
