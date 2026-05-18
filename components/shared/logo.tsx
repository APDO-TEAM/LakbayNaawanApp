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
        src="/naawan-logo.jpeg"
        alt="Municipality of Naawan"
        width={40}
        height={40}
        className="rounded-lg object-contain"
      />
      <span
        className={cn(
          "text-xl font-bold tracking-tight",
          variant === "dark" ? "text-stone-900" : "text-white"
        )}
      >
        Lakbay<span className={variant === "dark" ? "text-emerald-600" : "text-emerald-400"}>Naawan</span>
      </span>
    </Link>
  )
}
