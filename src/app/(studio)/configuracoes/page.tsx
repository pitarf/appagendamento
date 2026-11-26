import Link from "next/link"
import { PageHeader } from "@/components/blocks"
import { ProfileForm } from "@/components/pro-forms"
import { prisma } from "@/lib/db"
import { platformFeePercent, reaisInput } from "@/lib/money"
import { integrationStatus } from "@/lib/payments"
import { requireProfessional } from "@/lib/session"

export const metadata = { title: "Configurações" }

export default async function SettingsPage() {
  const { professional } = await requireProfessional()
  const user = await prisma.user.findUniqueOrThrow({ where: { id: professional.userId } })
  const status = integrationStatus()

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div>
        <PageHeader kicker="Consultório" title="Configurações" description="O que aparece na página pública e para onde o split deve ir." />
        <ProfileForm
          values={{
            name: user.name,
            headline: professional.headline,
            bio: professional.bio,
            city: professional.city,
            registry: professional.registry ?? "",
            walletId: professional.walletId ?? "",
            slug: professional.slug,
            price: reaisInput(professional.sessionPriceCents),
            sessionMinutes: professional.sessionMinutes,
          }}
        />
      </div>
      <aside className="h-fit rounded-2xl border border-border bg-card p-4 text-sm">
        <h2 className="font-serif text-2xl">Integrações</h2>
        <dl className="mt-3 space-y-3">
          <div>
            <dt className="text-muted-foreground">Pagamentos</dt>
            <dd>{status.payments}{status.paymentReady ? "" : " · falta configurar"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Taxa da plataforma</dt>
            <dd>{platformFeePercent()}%</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Lembretes</dt>
            <dd>{status.notifier}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Modo demo</dt>
            <dd>{status.demo ? "Ligado" : "Desligado"}</dd>
          </div>
        </dl>
        {status.paymentMissing.length > 0 ? (
          <p className="mt-3 text-muted-foreground">Faltam: {status.paymentMissing.join(", ")}.</p>
        ) : null}
        <Link href={`/p/${professional.slug}`} className="mt-4 inline-block text-primary">Abrir página pública</Link>
      </aside>
    </div>
  )
}
