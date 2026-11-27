"use client"

import type { ReactNode } from "react"
import { CalendarDays, Clock, Gem, LayoutDashboard, LogOut, Users } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { cn } from "@/lib/utils"

const icons = {
  painel: LayoutDashboard,
  agenda: CalendarDays,
  clientes: Users,
  horarios: Clock,
  planos: Gem,
  sessoes: CalendarDays,
}

export type ShellLink = { href: string; label: string; icon: keyof typeof icons }

export function Shell({
  name,
  links,
  demo,
  logoutAction,
  children,
}: {
  name: string
  links: ShellLink[]
  demo: boolean
  logoutAction: () => Promise<void>
  children: ReactNode
}) {
  const pathname = usePathname()
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="sticky top-0 z-30 border-b border-border bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4">
          <Logo />
          <div className="flex items-center gap-2">
            <p className="hidden text-sm text-muted-foreground sm:block">{name}</p>
            <ThemeToggle />
            <form action={logoutAction}>
              <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-full px-3 text-sm font-bold transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring motion-reduce:hover:translate-y-0" aria-label="Sair">
                <LogOut className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </form>
          </div>
        </div>
        {demo ? (
          <p className="border-t border-border bg-secondary/70 px-4 py-1.5 text-center text-xs text-muted-foreground">
            Modo demonstração ligado. Em produção, use DEMO_MODE=false.
          </p>
        ) : null}
      </header>
      <div className="mx-auto grid max-w-6xl md:grid-cols-[13rem_1fr]">
        <aside className="hidden px-3 py-6 md:block">
          <nav className="space-y-1">
            {links.map((link) => (
              <NavLink key={link.href} link={link} active={pathname === link.href || pathname.startsWith(`${link.href}/`)} />
            ))}
          </nav>
        </aside>
        <main className="min-w-0 px-4 py-6 pb-[calc(8.5rem+env(safe-area-inset-bottom))] md:pb-10">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 px-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] backdrop-blur md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <ul className="grid" style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}>
          {links.map((link) => {
            const Icon = icons[link.icon]
            const active = pathname === link.href || pathname.startsWith(`${link.href}/`)
            return (
              <li key={link.href} className="min-w-0">
                <Link href={link.href} aria-current={active ? "page" : undefined} className={cn("flex min-h-12 flex-col items-center justify-center gap-0.5 px-0.5 py-1 text-[11px] font-bold leading-tight", active ? "text-primary" : "text-muted-foreground")}>
                  <Icon className="h-5 w-5 shrink-0" aria-hidden />
                  <span className="max-w-full truncate">{link.label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}

function NavLink({ link, active }: { link: ShellLink; active: boolean }) {
  const Icon = icons[link.icon]
  return (
    <Link
      href={link.href}
      aria-current={active ? "page" : undefined}
      className={cn("flex min-h-11 items-center gap-2 rounded-2xl px-3 py-2 text-sm font-bold transition-colors", active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}
    >
      <Icon className="h-4 w-4" aria-hidden />
      {link.label}
    </Link>
  )
}
