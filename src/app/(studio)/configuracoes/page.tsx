import Link from "next/link"
import { PageHeader } from "@/components/blocks"
import { ProfileForm } from "@/components/pro-forms"
import { Badge } from "@/components/ui/badge"
import { prisma } from "@/lib/db"
import { formatBRL } from "@/lib/format"
import { platformFeePercent, reaisInput } from "@/lib/money"
import { integrationStatus } from "@/lib/payments"
import { requireProfessional } from "@/lib/session"

export const metadata = { title: "Configurações" }

export default async function SettingsPage() {
  const { professional } = await requireProfessional()
  const user = await prisma.user.findUniqueOrThrow({ where: { id: professional.userId } })
  const services = await prisma.service.findMany({ where: { professionalId: professional.id, active: true }, orderBy: { createdAt: "asc" } })
  const status = integrationStatus()

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div>
        <PageHeader kicker="Consultório" title="Configurações" description="O que aparece na página pública e para onde o split deve ir." />
        {services.length > 0 ? (
          <section className="mb-6">
            <h2 className="text-2xl">Serviços</h2>
            <ul className="mt-3 space-y-3">
              {services.map((service) => (
                <li key={service.id} className="rounded-3xl border border-border bg-card p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-lg font-bold">{service.name}</p>
                    <Badge tone="primary">{service.mode === "ONLINE" ? "Online" : "Presencial"}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">{formatBRL(service.priceCents)} · {service.durationMinutes} min</p>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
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
