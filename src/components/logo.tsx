import { cn } from "@/lib/utils"

export function Logo({ className, light = false }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-serif text-xl tracking-tight", className)}>
      <span
        className={cn(
          "grid h-8 w-8 place-items-center rounded-full",
          light ? "bg-[#f4fffc] text-[#0c4f48]" : "bg-primary text-primary-foreground",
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
