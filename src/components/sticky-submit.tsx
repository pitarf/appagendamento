import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function StickySubmit({ children, aboveNav = true, className }: { children: ReactNode; aboveNav?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        "fixed inset-x-0 z-40 border-t border-border bg-background/95 p-3 backdrop-blur md:static md:border-0 md:bg-transparent md:p-0",
        className,
      )}
      style={{ bottom: aboveNav ? "calc(4.25rem + env(safe-area-inset-bottom))" : "env(safe-area-inset-bottom)" }}
    >
      <div className="mx-auto max-w-6xl [&_button]:h-12 [&_button]:w-full md:[&_button]:w-auto">{children}</div>
    </div>
  )
}
