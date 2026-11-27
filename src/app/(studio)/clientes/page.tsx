import Link from "next/link"
import { PageHeader } from "@/components/blocks"
import { DetailSheet } from "@/components/detail-sheet"
import { ClientCreateEntry } from "@/components/pro-forms"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { prisma } from "@/lib/db"
import { formatBRL, formatDateTime, formatPhone } from "@/lib/format"
import { openBalanceCents } from "@/lib/money"
import { planById } from "@/lib/plans"
import { requireProfessional } from "@/lib/session"

export const metadata = { title: "Clientes" }

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const query = await searchParams
  const { professional } = await requireProfessional()
  const plan = planById(professional.plan)
  const all = await prisma.client.findMany({
    where: { professionalId: professional.id, archived: false },
    include: { payments: true, packages: true },
    orderBy: { name: "asc" },
  })
  const term = (query.q ?? "").trim().toLowerCase()
  const clients = term
    ? all.filter((client) => client.name.toLowerCase().includes(term) || client.email?.toLowerCase().includes(term))
    : all
  const upcoming = await prisma.appointment.findMany({
    where: { professionalId: professional.id, startsAt: { gte: new Date() }, status: { not: "CANCELLED" } },
    orderBy: { startsAt: "asc" },
    select: { clientId: true, startsAt: true },
  })
  const nextByClient = new Map<string, Date>()
  for (const appointment of upcoming) {
    if (!nextByClient.has(appointment.clientId)) nextByClient.set(appointment.clientId, appointment.startsAt)
  }
  const full = all.length >= plan.maxClients

  return (
    <div>
      <PageHeader
        kicker="Fichas"
        title="Clientes"
        description={`${all.length} de ${plan.maxClients} no plano ${plan.name}. O valor em branco usa ${formatBRL(professional.sessionPriceCents)}.`}
      />
      <form className="mb-4 flex gap-2">
        <Input name="q" type="search" enterKeyHint="search" defaultValue={query.q ?? ""} placeholder="Buscar por nome ou e-mail" aria-label="Buscar clientes" />
        <Button type="submit" variant="secondary">Buscar</Button>
      </form>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <div>
          {clients.length === 0 ? <p className="rounded-3xl border border-dashed border-border px-4 py-8 text-sm text-muted-foreground">Nenhum cliente com esse filtro.</p> : null}
          <div className="space-y-3 md:hidden">
            {clients.map((client) => {
              const balance = openBalanceCents({ payments: client.payments, packages: client.packages })
              const price = client.priceCents ?? professional.sessionPriceCents
              const next = nextByClient.get(client.id)
              return (
                <DetailSheet
                  key={client.id}
                  title={client.name}
                  summary={
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-lg font-bold">{client.name}</p>
                        {balance > 0 ? <Badge tone="warn">Em aberto</Badge> : <Badge tone="ok">Em dia</Badge>}
                      </div>
                      <p className="text-sm text-muted-foreground">{formatBRL(price)} por sessão</p>
                      <p className="text-sm">{next ? `Próxima sessão ${formatDateTime(next)}` : "Sem sessão marcada"}</p>
                    </div>
                  }
                >
                  <p>{formatPhone(client.phone) || "Sem telefone"}</p>
                  <p>{client.email || "Sem e-mail"}</p>
                  <p>{balance > 0 ? `Em aberto ${formatBRL(balance)}` : "Nada em aberto"}</p>
                  <p>{next ? `Próxima sessão ${formatDateTime(next)}` : "Sem sessão marcada"}</p>
                  <Button asChild><Link href={`/clientes/${client.id}`}>Abrir ficha</Link></Button>
                </DetailSheet>
              )
            })}
          </div>
          <div className="hidden overflow-hidden rounded-3xl border border-border bg-card md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-bold">Nome</th>
                  <th className="px-4 py-3 font-bold">Valor</th>
                  <th className="px-4 py-3 font-bold">Próxima sessão</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => {
                  const balance = openBalanceCents({ payments: client.payments, packages: client.packages })
                  const next = nextByClient.get(client.id)
                  return (
                    <tr key={client.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-3"><Link href={`/clientes/${client.id}`} className="font-bold hover:text-primary">{client.name}</Link><span className="block text-muted-foreground">{formatPhone(client.phone) || client.email || "Sem contato"}</span></td>
                      <td className="px-4 py-3 tabular-nums">{formatBRL(client.priceCents ?? professional.sessionPriceCents)}</td>
                      <td className="px-4 py-3">{next ? formatDateTime(next) : "—"}</td>
                      <td className="px-4 py-3">{balance > 0 ? <Badge tone="warn">Em aberto</Badge> : <Badge tone="ok">Em dia</Badge>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
        <ClientCreateEntry disabled={full} />
      </div>
    </div>
  )
}
