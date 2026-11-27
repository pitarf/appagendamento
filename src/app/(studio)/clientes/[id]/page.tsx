import Link from "next/link"
import { notFound } from "next/navigation"
import { Alert, PageHeader } from "@/components/blocks"
import { DetailSheet } from "@/components/detail-sheet"
import { ClientEditForm, PackageForm } from "@/components/pro-forms"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/db"
import { decryptNote } from "@/lib/crypto"
import { formatBRL, formatDateTime, formatPhone } from "@/lib/format"
import { appointmentStatusLabel } from "@/lib/labels"
import { openBalanceCents, reaisInput } from "@/lib/money"
import { requireProfessional } from "@/lib/session"
import { setClientArchived } from "@/server/pro-actions"

export const metadata = { title: "Ficha do cliente" }

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params
  const query = await searchParams
  const { professional } = await requireProfessional()
  const client = await prisma.client.findFirst({
    where: { id, professionalId: professional.id },
    include: {
      appointments: { orderBy: { startsAt: "desc" }, include: { payment: true } },
      packages: { orderBy: { createdAt: "desc" } },
      payments: true,
    },
  })
  if (!client) notFound()
  const balance = openBalanceCents({ payments: client.payments, packages: client.packages })

  return (
    <div>
      <PageHeader
        kicker="Ficha"
        title={client.name}
        description={`${formatPhone(client.phone) || "Sem telefone"} · ${client.email || "sem e-mail"}`}
        action={balance > 0 ? <Badge tone="warn">Em aberto · {formatBRL(balance)}</Badge> : <Badge tone="ok">Em dia</Badge>}
      />
      {query.erro ? <div className="mb-4"><Alert>{query.erro}</Alert></div> : null}
      {client.archived ? <div className="mb-4"><Alert>Cliente arquivado. Ele não conta no limite do plano.</Alert></div> : null}
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <section className="rounded-2xl border border-border bg-card p-4">
          <ClientEditForm
            defaultPrice={formatBRL(professional.sessionPriceCents)}
            client={{
              id: client.id,
              name: client.name,
              email: client.email ?? "",
              phone: client.phone ?? "",
              price: client.priceCents != null ? reaisInput(client.priceCents) : "",
              privateNotes: decryptNote(client.privateNotes),
            }}
          />
          <form action={setClientArchived} className="mt-4">
            <input type="hidden" name="id" value={client.id} />
            <input type="hidden" name="archived" value={client.archived ? "false" : "true"} />
            <Button type="submit" variant="outline">{client.archived ? "Reativar cliente" : "Arquivar cliente"}</Button>
          </form>
        </section>
        <div className="space-y-4">
          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-serif text-2xl">Sessões</h2>
            <ul className="mt-3 space-y-3">
              {client.appointments.length === 0 ? <li className="text-sm text-muted-foreground">Nenhuma sessão ainda.</li> : null}
              {client.appointments.map((appointment) => (
                <li key={appointment.id}>
                  <div className="md:hidden">
                    <DetailSheet
                      title={formatDateTime(appointment.startsAt)}
                      summary={
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold">{formatDateTime(appointment.startsAt)}</p>
                            <Badge tone={appointment.status === "PENDING_PAYMENT" ? "warn" : appointment.status === "COMPLETED" ? "ok" : "primary"}>{appointmentStatusLabel(appointment.status)}</Badge>
                          </div>
                          <p className="text-sm">{formatBRL(appointment.priceCents)}</p>
                        </div>
                      }
                    >
                      <p>{appointmentStatusLabel(appointment.status)} · {formatBRL(appointment.priceCents)}</p>
                      {appointment.payment?.status === "PENDING" ? <Button asChild><Link href={`/pagamento/${appointment.payment.id}`}>Abrir Pix</Link></Button> : <p className="text-sm text-muted-foreground">Sem Pix em aberto.</p>}
                    </DetailSheet>
                  </div>
                  <div className="hidden text-sm md:block">
                    <p>{formatDateTime(appointment.startsAt)} · {formatBRL(appointment.priceCents)}</p>
                    <p className="text-muted-foreground">
                      {appointmentStatusLabel(appointment.status)}
                      {appointment.payment?.status === "PENDING" ? <> · <Link className="text-primary" href={`/pagamento/${appointment.payment.id}`}>Pix em aberto</Link></> : null}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
          <section className="rounded-2xl border border-border bg-card p-4">
            <h2 className="font-serif text-2xl">Pacotes</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {client.packages.length === 0 ? <li className="text-muted-foreground">Nenhum pacote recorrente.</li> : null}
              {client.packages.map((item) => (
                <li key={item.id} className="rounded-2xl bg-secondary px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold">{item.title}</p>
                    <Badge tone={item.status === "ACTIVE" ? "ok" : "neutral"}>{item.status === "ACTIVE" ? "Ativo" : item.status}</Badge>
                  </div>
                  <p className="mt-1">{formatBRL(item.monthlyCents)} · {item.sessionsPerMonth} sessões</p>
                  <p className="text-muted-foreground">{item.nextDueAt ? `Próximo vencimento ${formatDateTime(item.nextDueAt)}` : "Sem vencimento"}</p>
                </li>
              ))}
            </ul>
          </section>
          <PackageForm clientId={client.id} />
        </div>
      </div>
    </div>
  )
}
