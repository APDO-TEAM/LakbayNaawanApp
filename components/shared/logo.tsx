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
        <svg
          viewBox="0 0 120 10"
          preserveAspectRatio="none"
          className={cn(
            "w-full h-1.5 mt-0.5",
            variant === "dark" ? "text-emerald-600" : "text-emerald-400"
          )}
          aria-hidden="true"
        >
          <path
            d="M0 5 Q 15 0, 30 5 T 60 5 T 90 5 T 120 5"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
      </span>
    </Link>
  )
}
