import { Leaf } from "lucide-react"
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
      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-600">
        <Leaf size={18} className="text-white" />
      </div>
      <span
        className={cn(
          "text-lg font-bold tracking-tight",
          variant === "dark" ? "text-stone-900" : "text-white"
        )}
      >
        Lakbay<span className={variant === "dark" ? "text-emerald-600" : "text-emerald-400"}>Naawan</span>
      </span>
    </Link>
  )
}
