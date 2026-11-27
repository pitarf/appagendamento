import Link from "next/link"
import { PageHeader } from "@/components/blocks"
import { Badge } from "@/components/ui/badge"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { prisma } from "@/lib/db"
import { formatBRL, formatDateTime } from "@/lib/format"
import { appointmentStatusLabel } from "@/lib/labels"
import { dispatchDueReminders } from "@/lib/reminders"
import { requireClient } from "@/lib/session"

export const metadata = { title: "Minhas sessões" }

export default async function AccountPage() {
  const session = await requireClient()
  await dispatchDueReminders(prisma)
  const profiles = await prisma.client.findMany({
    where: { userId: session.uid },
    select: {
      id: true,
      name: true,
      professional: { select: { slug: true, professionLabel: true, user: { select: { name: true } } } },
      appointments: {
        orderBy: { startsAt: "desc" },
        select: {
          id: true,
          startsAt: true,
          status: true,
          priceCents: true,
          manageToken: true,
          payment: { select: { id: true, status: true } },
        },
      },
    },
  })
  const appointments = profiles.flatMap((profile) =>
    profile.appointments.map((appointment) => ({ ...appointment, professional: profile.professional })),
  )
  const now = new Date()
  const upcoming = appointments.filter((item) => item.startsAt >= now && item.status !== "CANCELLED")
  const history = appointments.filter((item) => item.startsAt < now || item.status === "CANCELLED")

  return (
    <div>
      <PageHeader kicker="Sua conta" title={`Olá, ${session.name.split(" ")[0]}`} description="Pague um Pix em aberto, cancele ou escolha outro horário pelo link da sessão." />
      <Tabs defaultValue="proximas">
        <TabsList>
          <TabsTrigger value="proximas">Próximas</TabsTrigger>
          <TabsTrigger value="historico">Histórico</TabsTrigger>
        </TabsList>
        <TabsContent value="proximas">
          <AppointmentList items={upcoming} empty="Nenhuma sessão marcada." />
        </TabsContent>
        <TabsContent value="historico">
          <AppointmentList items={history} empty="Sem histórico ainda." />
        </TabsContent>
      </Tabs>
      <div className="mt-8 flex flex-wrap gap-2">
        {profiles.map((profile) => (
          <Link key={profile.id} href={`/p/${profile.professional.slug}`} className="rounded-full border border-border bg-card px-4 py-2 text-sm">
            Agendar com {profile.professional.user.name}
          </Link>
        ))}
      </div>
    </div>
  )
}

function AppointmentList({
  items,
  empty,
}: {
  empty: string
  items: {
    id: string
    startsAt: Date
    status: string
    priceCents: number
    manageToken: string
    payment: { id: string; status: string } | null
    professional: { user: { name: string }; professionLabel: string }
  }[]
}) {
  if (items.length === 0) return <p className="text-sm text-muted-foreground">{empty}</p>
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="rounded-2xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-medium">{item.professional.user.name}</p>
              <p className="text-sm text-muted-foreground">{item.professional.professionLabel} · {formatDateTime(item.startsAt)} · {formatBRL(item.priceCents)}</p>
            </div>
            <Badge tone={item.status === "PENDING_PAYMENT" ? "warn" : item.status === "CONFIRMED" ? "primary" : "neutral"}>{appointmentStatusLabel(item.status)}</Badge>
          </div>
          <div className="mt-3 grid gap-2">
            <Link href={`/consulta/${item.manageToken}`} className="inline-flex h-12 items-center justify-center rounded-full bg-secondary text-sm font-bold">Remarcar ou cancelar</Link>
            {item.payment?.status === "PENDING" ? <Link href={`/pagamento/${item.payment.id}`} className="inline-flex h-12 items-center justify-center rounded-full bg-cta text-sm font-bold text-cta-foreground">Pagar Pix</Link> : null}
          </div>
        </li>
      ))}
    </ul>
  )
}
