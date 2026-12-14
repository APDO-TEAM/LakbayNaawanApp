import Image from "@/components/shared/safe-image"
import Link from "next/link"
import { cn } from "@/lib/utils"

interface LogoProps {
  className?: string
  variant?: "dark" | "light"
}

export function Logo({ className, variant = "dark" }: LogoProps) {
  return (
    <Link
      href="/"
      className={cn("flex items-center gap-2", className)}
    >
      <Image
        src="/naawan-logo.png"
        alt="Municipality of Naawan"
        width={40}
        height={40}
        className="rounded-lg object-contain"
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "text-xl font-bold tracking-tight",
            variant === "dark" ? "text-stone-900" : "text-white"
          )}
        >
          Lakbay<span className={variant === "dark" ? "text-emerald-600" : "text-emerald-400"}>Naawan</span>
        </span>
        {/* Tapered ribbon with two gentle peaks, thin at both tips and
            widest at each crest — matches the provided mockup's wave
            under the wordmark. */}
        <svg
          viewBox="0 0 120 24"
          preserveAspectRatio="none"
          className="w-full h-3 mt-0.5"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="logo-wave-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor={variant === "dark" ? "#0d9488" : "#5eead4"} />
              <stop offset="100%" stopColor={variant === "dark" ? "#5eead4" : "#ccfbf1"} />
            </linearGradient>
          </defs>
          <path
            d="M2 16 Q20 2,36 6 Q50 10,62 11 Q76 12,90 7 Q105 4,118 14 Q105 10,90 13 Q76 16,62 18 Q50 20,36 12 Q20 10,2 16 Z"
            fill="url(#logo-wave-gradient)"
          />
        </svg>
      </span>
    </Link>
  )
}
