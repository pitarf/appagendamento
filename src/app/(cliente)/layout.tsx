import { Shell, type ShellLink } from "@/components/shell"
import { prisma } from "@/lib/db"
import { isDemoMode } from "@/lib/demo"
import { requireClient } from "@/lib/session"
import { logout } from "@/server/auth-actions"

export default async function ClientLayout({ children }: { children: React.ReactNode }) {
  const session = await requireClient()
  const profile = await prisma.client.findFirst({
    where: { userId: session.uid, archived: false },
    include: { professional: true },
    orderBy: { createdAt: "asc" },
  })
  const links: ShellLink[] = [{ href: "/minha-conta", label: "Sessões", icon: "sessoes" }]
  if (profile) links.push({ href: `/p/${profile.professional.slug}`, label: "Agendar", icon: "agenda" })
  return (
    <Shell name={session.name} links={links} demo={isDemoMode()} logoutAction={logout}>
      {children}
    </Shell>
  )
}
