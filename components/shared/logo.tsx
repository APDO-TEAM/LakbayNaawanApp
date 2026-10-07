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
            d="M0 7 Q 35 -3, 65 5 Q 85 10, 120 3"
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
