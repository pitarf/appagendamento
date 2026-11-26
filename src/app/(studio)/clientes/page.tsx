import Link from "next/link"
import { PageHeader } from "@/components/blocks"
import { ClientCreateForm } from "@/components/pro-forms"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { prisma } from "@/lib/db"
import { formatBRL, formatPhone } from "@/lib/format"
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
  const full = all.length >= plan.maxClients

  return (
    <div>
      <PageHeader
        kicker="Fichas"
        title="Clientes"
        description={`${all.length} de ${plan.maxClients} no plano ${plan.name}. O valor em branco usa ${formatBRL(professional.sessionPriceCents)}.`}
      />
      <form className="mb-4 max-w-sm">
        <Input name="q" defaultValue={query.q ?? ""} placeholder="Buscar por nome ou e-mail" aria-label="Buscar clientes" />
      </form>
      <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {clients.length === 0 ? <li className="px-4 py-8 text-sm text-muted-foreground">Nenhum cliente com esse filtro.</li> : null}
          {clients.map((client) => {
            const balance = openBalanceCents({ payments: client.payments, packages: client.packages })
            return (
              <li key={client.id}>
                <Link href={`/clientes/${client.id}`} className="grid gap-1 px-4 py-3 hover:bg-secondary/50 sm:grid-cols-[1fr_auto_auto] sm:items-center">
                  <span>
                    <span className="block font-medium">{client.name}</span>
                    <span className="block text-sm text-muted-foreground">{formatPhone(client.phone) || client.email || "Sem contato"}</span>
                  </span>
                  <span className="text-sm">{formatBRL(client.priceCents ?? professional.sessionPriceCents)}</span>
                  {balance > 0 ? <Badge tone="warn">Em aberto</Badge> : <Badge tone="ok">Em dia</Badge>}
                </Link>
              </li>
            )
          })}
        </ul>
        <ClientCreateForm disabled={full} />
      </div>
    </div>
  )
}
