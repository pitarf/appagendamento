import Link from "next/link"
import { redirect } from "next/navigation"
import { Shell, type ShellLink } from "@/components/shell"
import { accessOf, trialDaysLeft } from "@/lib/billing"
import { platformFeePercent } from "@/lib/money"
import { chargesEnabled } from "@/lib/payments/account"
import { isDemoMode } from "@/lib/demo"
import { requireProfessional } from "@/lib/session"
import { logout } from "@/server/auth-actions"

const links: ShellLink[] = [
  { href: "/painel", label: "Painel", icon: "painel" },
  { href: "/agenda", label: "Agenda", icon: "agenda" },
  { href: "/clientes", label: "Clientes", icon: "clientes" },
  { href: "/disponibilidade", label: "Horários", icon: "horarios" },
  { href: "/faturamento", label: "Plano", icon: "planos" },
]

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  const { professional } = await requireProfessional()
  if (!professional.onboardingComplete) redirect("/comecar")
  const access = accessOf(professional)
  const days = trialDaysLeft(professional.trialEndsAt)
  return (
    <Shell name={professional.user.name} links={links} demo={isDemoMode()} logoutAction={logout}>
      {professional.billingStatus === "TRIALING" ? <p className="mb-4 rounded-2xl bg-accent px-4 py-3 text-sm">Teste grátis: {days} dias restantes. <Link className="font-bold" href="/faturamento">Ver planos</Link></p> : null}
      {access === "blocked" ? <p className="mb-4 rounded-2xl bg-primary/15 px-4 py-3 text-sm">Assinatura vencida. A agenda não recebe horários novos, mas seus clientes e sessões continuam aqui. <Link className="font-bold" href="/faturamento">Regularizar</Link></p> : null}
      {!chargesEnabled(professional) ? <p className="mb-4 rounded-2xl bg-cta/15 px-4 py-3 text-sm">Para cobrar clientes, conecte o Mercado Pago. O valor cai na sua conta e a Liora fica com {platformFeePercent()}%. <Link className="font-bold" href="/configuracoes">Conectar Mercado Pago</Link></p> : null}
      {children}
    </Shell>
  )
}
