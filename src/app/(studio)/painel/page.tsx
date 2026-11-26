import Link from "next/link"
import { Alert, PageHeader, Stat } from "@/components/blocks"
import { CopyButton } from "@/components/copy-button"
import { Badge } from "@/components/ui/badge"
import { prisma } from "@/lib/db"
import { formatBRL, formatDateTime } from "@/lib/format"
import { openBalanceCents } from "@/lib/money"
import { requestOrigin } from "@/lib/origin"
import { planById } from "@/lib/plans"
import { channelLabel, reminderStatusLabel } from "@/lib/labels"
import { dispatchDueReminders } from "@/lib/reminders"
import { requireProfessional } from "@/lib/session"
import { addMonthsSP, startOfMonthSP } from "@/lib/time"

export const metadata = { title: "Painel" }

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const query = await searchParams
  const { professional } = await requireProfessional()
  await dispatchDueReminders(prisma)
  const plan = planById(professional.plan)
  const clients = await prisma.client.findMany({
    where: { professionalId: professional.id, archived: false },
    include: { payments: true, packages: true },
    orderBy: { name: "asc" },
  })
  const paid = await prisma.payment.findMany({
    where: {
      professionalId: professional.id,
      status: "PAID",
      kind: "SESSION",
      paidAt: { gte: startOfMonthSP(), lt: addMonthsSP(new Date(), 1) },
    },
  })
  const revenue = paid.reduce((sum, payment) => sum + payment.amountCents, 0)
  const net = paid.reduce((sum, payment) => sum + payment.netCents, 0)
  const rows = clients.map((client) => {
    const balance = openBalanceCents({ payments: client.payments, packages: client.packages })
    return {
      id: client.id,
      name: client.name,
      price: client.priceCents ?? professional.sessionPriceCents,
      balance,
      owing: balance > 0,
    }
  })
  const owing = rows.filter((row) => row.owing)
  const upcoming = await prisma.appointment.findMany({
    where: { professionalId: professional.id, startsAt: { gte: new Date() }, status: { not: "CANCELLED" } },
    include: { client: { select: { id: true, name: true } } },
    orderBy: { startsAt: "asc" },
    take: 5,
  })
  const reminders = await prisma.reminder.findMany({
    where: {
      OR: [{ appointment: { professionalId: professional.id } }, { package: { professionalId: professional.id } }],
    },
    orderBy: { scheduledFor: "desc" },
    take: 6,
  })
  const origin = await requestOrigin()

  return (
    <div>
      <PageHeader
        kicker={professional.professionLabel}
        title="Painel"
        description="Clientes ativos, o que entrou neste mês e quem ainda tem Pix em aberto."
        action={<CopyButton value={`${origin}/p/${professional.slug}`} label="Copiar link" />}
      />
      {query.erro ? <Alert>{query.erro}</Alert> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Clientes" value={`${clients.length}/${plan.maxClients}`} hint={`Plano ${plan.name}`} />
        <Stat label="Receita do mês" value={formatBRL(revenue)} hint={`Na sua conta, depois da taxa: ${formatBRL(net)}`} />
        <Stat label="Em dia" value={String(rows.length - owing.length)} hint="Sem saldo em aberto" />
        <Stat label="Em aberto" value={formatBRL(owing.reduce((sum, row) => sum + row.balance, 0))} hint={`${owing.length} ${owing.length === 1 ? "pessoa" : "pessoas"}`} />
      </div>

      <section className="mt-8">
        <h2 className="font-serif text-2xl">Valor por cliente</h2>
        <ul className="mt-3 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {rows.map((row) => (
            <li key={row.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto_auto] sm:items-center sm:gap-4">
              <Link href={`/clientes/${row.id}`} className="font-medium hover:text-primary">{row.name}</Link>
              <span className="text-sm text-muted-foreground">{formatBRL(row.price)} / sessão</span>
              {row.owing ? <Badge tone="warn">Em aberto · {formatBRL(row.balance)}</Badge> : <Badge tone="ok">Em dia</Badge>}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <h2 className="font-serif text-2xl">Próximas sessões</h2>
          <ul className="mt-3 space-y-2">
            {upcoming.length === 0 ? <li className="text-sm text-muted-foreground">Nada marcado daqui para a frente.</li> : null}
            {upcoming.map((appointment) => (
              <li key={appointment.id} className="rounded-2xl border border-border bg-card px-4 py-3">
                <p className="font-medium">{appointment.client.name}</p>
                <p className="text-sm text-muted-foreground">{formatDateTime(appointment.startsAt)} · {formatBRL(appointment.priceCents)}</p>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2 className="font-serif text-2xl">Lembretes</h2>
          <p className="mt-1 text-sm text-muted-foreground">Confirmação 24h antes e aviso de vencimento. O envio real está em modo stub.</p>
          <ul className="mt-3 space-y-2">
            {reminders.length === 0 ? <li className="text-sm text-muted-foreground">Nenhum lembrete ainda.</li> : null}
            {reminders.map((reminder) => (
              <li key={reminder.id} className="rounded-2xl border border-border bg-card px-4 py-3">
                <p className="text-sm">{reminder.preview}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {channelLabel(reminder.channel)} · {reminderStatusLabel(reminder.status)} · {formatDateTime(reminder.scheduledFor)}
                </p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  )
}
