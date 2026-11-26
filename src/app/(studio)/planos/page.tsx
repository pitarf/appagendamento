import { Alert, Notice, PageHeader } from "@/components/blocks"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/db"
import { formatBRL, formatDateTime } from "@/lib/format"
import { PLANS, planById } from "@/lib/plans"
import { requireProfessional } from "@/lib/session"
import { changePlan } from "@/server/pro-actions"
import { cn } from "@/lib/utils"

export const metadata = { title: "Planos" }

export default async function PlansPage({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const query = await searchParams
  const { professional } = await requireProfessional()
  const count = await prisma.client.count({ where: { professionalId: professional.id, archived: false } })
  const current = planById(professional.plan)
  const subscription = await prisma.platformSubscription.findFirst({
    where: { professionalId: professional.id, status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
  })

  return (
    <div>
      <PageHeader
        kicker="Assinatura"
        title="Planos"
        description={`Você está no ${current.name}, com ${count} de ${current.maxClients} clientes. No sandbox a troca é imediata. Com o Asaas, esta ação cria a assinatura.`}
      />
      {query.erro ? <div className="mb-4"><Alert>{query.erro}</Alert></div> : null}
      {query.ok ? <div className="mb-4"><Notice>Plano atualizado.</Notice></div> : null}
      {subscription ? <p className="mb-4 text-sm text-muted-foreground">Período atual até {formatDateTime(subscription.currentPeriodEnd)} · provedor {subscription.provider}.</p> : null}
      <div className="mb-6 h-2 overflow-hidden rounded-full bg-secondary">
        <div className="h-full bg-primary" style={{ width: `${Math.min(100, (count / current.maxClients) * 100)}%` }} />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {Object.values(PLANS).map((plan) => {
          const active = plan.id === professional.plan
          const blocked = count > plan.maxClients
          return (
            <article key={plan.id} className={cn("flex flex-col rounded-2xl border bg-card p-5", active ? "border-primary" : "border-border")}>
              <h2 className="font-serif text-2xl">{plan.name}</h2>
              <p className="mt-2 font-serif text-3xl">{formatBRL(plan.priceCents)}<span className="text-base text-muted-foreground">/mês</span></p>
              <p className="mt-2 flex-1 text-sm text-muted-foreground">Até {plan.maxClients} clientes. {plan.description}</p>
              {active ? (
                <p className="mt-4 text-sm font-medium text-primary">Plano atual</p>
              ) : (
                <form action={changePlan} className="mt-4">
                  <input type="hidden" name="plan" value={plan.id} />
                  <Button type="submit" variant={blocked ? "outline" : "default"} disabled={blocked}>
                    {blocked ? "Clientes demais" : "Mudar para este plano"}
                  </Button>
                </form>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
