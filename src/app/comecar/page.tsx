import { Track } from "@/components/analytics"
import { Logo } from "@/components/logo"
import { OnboardingWizard } from "@/components/onboarding-wizard"
import { ThemeToggle } from "@/components/theme-toggle"
import { prisma } from "@/lib/db"
import { requireProfessional } from "@/lib/session"

export const metadata = { title: "Configurar consultório" }

export default async function StartPage({ searchParams }: { searchParams: Promise<{ evento?: string; dev?: string; verificado?: string }> }) {
  const { professional } = await requireProfessional()
  const query = await searchParams
  const user = await prisma.user.findUnique({ where: { id: professional.userId } })
  return (
    <main className="mx-auto min-h-dvh max-w-2xl px-4 py-8 pb-28">
      {query.evento === "cadastro" ? <Track event="sign_up" /> : null}
      <Track event="start_trial" />
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <p className="text-sm font-bold text-primary">Teste grátis de 14 dias no plano Médio</p>
      {!user?.emailVerifiedAt ? <p className="mt-3 rounded-2xl bg-accent px-4 py-3 text-sm">Confirme seu e-mail para ficar tranquilo. Olhe a caixa de entrada. A agenda já pode ser configurada.</p> : null}
      {query.verificado ? <p className="mt-3 rounded-2xl bg-ok/15 px-4 py-3 text-sm text-ok">E-mail confirmado.</p> : null}
      {query.dev ? <p className="mt-3 break-all rounded-2xl bg-secondary px-4 py-3 text-xs">Ambiente local, sem Resend. Link de verificação: {query.dev}</p> : null}
      <div className="mt-6">
        <OnboardingWizard slug={professional.slug} />
      </div>
    </main>
  )
}
