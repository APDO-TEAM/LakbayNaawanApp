import Image from "next/image"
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
        {/* Echoes the official seal's ocean-wave band: a constant-width
            filled stripe in one smooth sine curve, with a lighter curve
            threading through it like the seal's white wave highlight. */}
        <svg
          viewBox="0 0 120 20"
          preserveAspectRatio="none"
          className={cn(
            "w-full h-2.5 mt-0.5",
            variant === "dark" ? "text-emerald-600" : "text-emerald-400"
          )}
          aria-hidden="true"
        >
          <path
            d="M4 7 C24 0, 44 0, 60 7 C76 14, 96 14, 116 7 L116 12 C96 19, 76 19, 60 12 C44 5, 24 5, 4 12 Z"
            fill="currentColor"
          />
          <path
            d="M4 9 C24 2, 44 2, 60 9 C76 16, 96 16, 116 9"
            fill="none"
            stroke="white"
            strokeOpacity="0.5"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </Link>
  )
}
