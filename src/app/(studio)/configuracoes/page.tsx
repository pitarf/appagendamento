import Link from "next/link"
import { PageHeader } from "@/components/blocks"
import { ProfileForm } from "@/components/pro-forms"
import { Badge } from "@/components/ui/badge"
import { prisma } from "@/lib/db"
import { formatBRL } from "@/lib/format"
import { platformFeePercent, reaisInput } from "@/lib/money"
import { integrationStatus } from "@/lib/payments"
import { chargesEnabled, connectedUserId } from "@/lib/payments/account"
import { requireProfessional } from "@/lib/session"

export const metadata = { title: "Configurações" }

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ mp?: string }> }) {
  const query = await searchParams
  const { professional } = await requireProfessional()
  const user = await prisma.user.findUniqueOrThrow({ where: { id: professional.userId } })
  const services = await prisma.service.findMany({ where: { professionalId: professional.id, active: true }, orderBy: { createdAt: "asc" } })
  const status = integrationStatus()

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <div>
        <PageHeader kicker="Consultório" title="Configurações" description="O que aparece na página pública e a conta que recebe os clientes." />
        <section className="mb-6 rounded-3xl border border-border bg-card p-4">
          <h2 className="text-2xl">Mercado Pago</h2>
          <p className="mt-2 text-sm text-muted-foreground">O cliente paga com Pix ou cartão. O dinheiro cai na sua conta e a Liora retém {platformFeePercent()}%.</p>
          {query.mp === "erro" ? <p className="mt-3 rounded-2xl bg-destructive/10 px-3 py-2 text-sm text-destructive">Não foi possível conectar. Tente de novo.</p> : null}
          {professional.mpAccessToken ? (
            <p className="mt-3 text-sm font-bold text-ok">Conta conectada{connectedUserId(professional) ? ` · ${connectedUserId(professional)}` : ""}.</p>
          ) : (
            <a href="/api/mercadopago/conectar" className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-cta text-sm font-bold text-cta-foreground">Conectar Mercado Pago</a>
          )}
          {!chargesEnabled(professional) ? <p className="mt-3 text-sm">Sem essa conexão, a página pública não gera cobrança.</p> : null}
        </section>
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
