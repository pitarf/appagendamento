import { Shell, type ShellLink } from "@/components/shell"
import { isDemoMode } from "@/lib/demo"
import { requireProfessional } from "@/lib/session"
import { logout } from "@/server/auth-actions"

const links: ShellLink[] = [
  { href: "/painel", label: "Painel", icon: "painel" },
  { href: "/agenda", label: "Agenda", icon: "agenda" },
  { href: "/clientes", label: "Clientes", icon: "clientes" },
  { href: "/disponibilidade", label: "Horários", icon: "horarios" },
  { href: "/planos", label: "Planos", icon: "planos" },
]

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const { professional } = await requireProfessional()
  return (
    <Shell name={professional.user.name} links={links} demo={isDemoMode()} logoutAction={logout}>
      {children}
    </Shell>
  )
}
