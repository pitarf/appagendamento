import { cn } from "@/lib/utils"

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-xl font-extrabold tracking-tight", className)}>
      <span
        className={cn(
          "grid h-9 w-9 place-items-center rounded-2xl shadow-sm",
          light ? "bg-white text-[#0f766e]" : "bg-primary text-primary-foreground",
        )}
        aria-hidden
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M5 15c3-7 11-7 14 0" />
          <path d="M8 15c1.6-3 6.4-3 8 0" />
        </svg>
      </span>
      Liora
    </span>
  )
}
