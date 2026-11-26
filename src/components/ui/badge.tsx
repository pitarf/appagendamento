import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function Badge({ className, tone = "neutral", children }: { className?: string; tone?: "neutral" | "ok" | "warn" | "primary"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium",
        tone === "neutral" && "bg-secondary text-secondary-foreground",
        tone === "ok" && "bg-ok/12 text-ok",
        tone === "warn" && "bg-warm/12 text-warm",
        tone === "primary" && "bg-primary/12 text-primary",
        className,
      )}
    >
      {children}
    </span>
  )
}
