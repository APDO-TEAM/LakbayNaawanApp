import { cn } from "@/lib/utils"

interface PageHeaderProps {
  title: string
  description?: string
  className?: string
  children?: React.ReactNode
}

export function PageHeader({
  title,
  description,
  className,
  children,
}: PageHeaderProps) {
  return (
    <div className={cn("mb-6 sm:mb-8", className)}>
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 sm:gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-stone-900">
            {title}
          </h1>
          {description && (
            <p className="mt-2 text-base sm:text-lg text-stone-600">{description}</p>
          )}
        </div>
        {children && <div className="shrink-0 mt-1 sm:mt-0">{children}</div>}
      </div>
    </div>
  )
}
