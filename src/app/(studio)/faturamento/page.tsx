import { Track } from "@/components/analytics"
import { Alert, Notice, PageHeader } from "@/components/blocks"
import { Badge } from "@/components/ui/badge"
import { annualTotal, catalogPlan, planCatalog, trialDaysLeft, accessOf } from "@/lib/billing"
import { prisma } from "@/lib/db"
import { formatBRL, formatDateTime } from "@/lib/format"
import { requireProfessional } from "@/lib/session"
import { cancelSubscription, startCheckout } from "@/server/billing-actions"

export const metadata = { title: "Faturamento" }

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ erro?: string; cancelado?: string; evento?: string }> }) {
  const query = await searchParams
  const { professional } = await requireProfessional()
  const plans = await planCatalog(prisma)
  const current = catalogPlan(plans, professional.plan)
  const access = accessOf(professional)
  const days = trialDaysLeft(professional.trialEndsAt)
  const invoices = await prisma.payment.findMany({
    where: { professionalId: professional.id, kind: "PLATFORM_PLAN" },
    orderBy: { createdAt: "desc" },
    take: 8,
  })

  return (
    <div>
      {query.evento === "assinatura" ? <Track event="subscribe" /> : null}
      <PageHeader kicker="Assinatura" title="Faturamento" description="14 dias de teste. Depois, mensal ou anual no Pix ou no cartão. Se vencer, a agenda pausa e nada é apagado." />
      {query.erro ? <Alert>{query.erro}</Alert> : null}
      {query.cancelado ? <Notice>Cancelamento registrado. O acesso segue até o fim do período já pago.</Notice> : null}
      <div className="mb-6 rounded-3xl border border-border bg-card p-5">
        <p className="text-sm font-bold uppercase tracking-[0.14em] text-muted-foreground">Situação</p>
        <p className="mt-2 text-3xl">{professional.billingStatus === "TRIALING" ? `Teste · ${days} dias` : access === "blocked" ? "Pausada" : current.name}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          {professional.periodEndsAt ? `Período até ${formatDateTime(professional.periodEndsAt)}.` : "Período em aberto."} Plano {current.name}, até {current.maxClients} clientes.
        </p>
        {access === "blocked" ? <p className="mt-3 text-sm">Novos horários e novos clientes estão pausados. O histórico continua aqui.</p> : null}
        <form action={cancelSubscription} className="mt-4">
          <button className="text-sm font-bold text-muted-foreground underline" type="submit">Cancelar ao fim do período</button>
        </form>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {plans.map((plan) => (
          <article key={plan.id} className="rounded-3xl border border-border bg-card p-5">
            <h2 className="text-2xl">{plan.name}</h2>
            <p className="mt-1 text-sm text-muted-foreground">Até {plan.maxClients} clientes. {plan.description}</p>
            <p className="mt-3 tabular-nums">{formatBRL(plan.monthlyPriceCents)}/mês ou {formatBRL(annualTotal(plan.monthlyPriceCents, plan.annualDiscountPercent))}/ano</p>
            <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap">
              <Pay plan={plan.id} interval="MONTHLY" method="PIX" label="Pix mensal" />
              <Pay plan={plan.id} interval="YEARLY" method="PIX" label="Pix anual" />
              <Pay plan={plan.id} interval="MONTHLY" method="CREDIT_CARD" label="Cartão mensal" />
            </div>
          </article>
        ))}
      </div>
      <section className="mt-8">
        <h2 className="text-2xl">Cobranças</h2>
        <ul className="mt-3 space-y-2 text-sm">
          {invoices.length === 0 ? <li className="text-muted-foreground">Nenhuma cobrança ainda. O teste não gera fatura.</li> : null}
          {invoices.map((invoice) => (
            <li key={invoice.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3">
              <span>{invoice.planCode} · {invoice.billingInterval === "YEARLY" ? "anual" : "mensal"} · {formatBRL(invoice.amountCents)}</span>
              <Badge tone={invoice.status === "PAID" ? "ok" : "warn"}>{invoice.status === "PAID" ? "Pago" : "Em aberto"}</Badge>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

function Pay({ plan, interval, method, label }: { plan: string; interval: string; method: string; label: string }) {
  return (
    <form action={startCheckout}>
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="interval" value={interval} />
      <input type="hidden" name="method" value={method} />
      <button className="inline-flex h-12 w-full items-center justify-center rounded-full border border-border px-3 text-sm font-bold hover:bg-accent sm:w-auto" type="submit">{label}</button>
    </form>
  )
}
