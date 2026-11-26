import * as React from "react"
import { cn } from "@/lib/utils"

export function Select({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-11 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none ring-ring focus-visible:ring-2",
        className,
      )}
      {...props}
    />
  )
}
