import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function Badge({ className, tone = "neutral", children }: { className?: string; tone?: "neutral" | "ok" | "warn" | "primary"; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-bold",
        tone === "neutral" && "bg-secondary text-secondary-foreground",
        tone === "ok" && "bg-ok/15 text-ok",
        tone === "warn" && "bg-warn/15 text-warn",
        tone === "primary" && "bg-primary text-primary-foreground",
        className,
      )}
    >
      {children}
    </span>
  )
}
