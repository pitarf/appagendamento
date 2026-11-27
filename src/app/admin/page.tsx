import Link from "next/link"
import { DetailSheet } from "@/components/detail-sheet"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { prisma } from "@/lib/db"
import { formatBRL } from "@/lib/format"
import { requireSuperadmin } from "@/lib/session"
import { logout } from "@/server/auth-actions"

export const metadata = { title: "Admin" }

export default async function AdminPage() {
  await requireSuperadmin()
  const professionals = await prisma.professional.findMany({
    include: { user: true, _count: { select: { clients: true } } },
    orderBy: { createdAt: "desc" },
  })
  const settings = await prisma.planSetting.findMany()
  const price = new Map(settings.map((item) => [item.id, item.monthlyPriceCents]))
  const active = professionals.filter((item) => item.billingStatus === "ACTIVE")
  const trials = professionals.filter((item) => item.billingStatus === "TRIALING")
  const late = professionals.filter((item) => item.billingStatus === "PAST_DUE" || (item.billingStatus !== "TRIALING" && item.billingStatus !== "ACTIVE" && item.periodEndsAt && item.periodEndsAt < new Date()))
  const mrr = active.reduce((sum, item) => sum + (price.get(item.plan) ?? 0), 0)

  return (
    <main className="mx-auto min-h-dvh max-w-5xl overflow-x-clip px-4 py-8 pb-[calc(2rem+env(safe-area-inset-bottom))]">
      <div className="mb-6 flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <form action={logout}><button className="h-11 rounded-full px-3 text-sm font-bold" type="submit">Sair</button></form>
        </div>
      </div>
      <h1 className="text-4xl">A Liora por dentro</h1>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Profissionais" value={String(professionals.length)} />
        <Stat label="MRR" value={formatBRL(mrr)} />
        <Stat label="Trials" value={String(trials.length)} />
        <Stat label="Inadimplentes" value={String(late.length)} />
      </div>
      {professionals.length === 0 ? <p className="mt-8 text-sm text-muted-foreground">Nenhum profissional ainda.</p> : null}
      <div className="mt-8 space-y-3 md:hidden">
        {professionals.map((item) => (
          <DetailSheet
            key={item.id}
            title={item.user.name}
            summary={
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-lg font-bold">{item.user.name}</p>
                  <Badge tone={item.billingStatus === "ACTIVE" ? "ok" : item.billingStatus === "TRIALING" ? "primary" : "warn"}>{item.billingStatus}</Badge>
                </div>
                <p className="text-sm">{item.professionLabel} · {item.plan}</p>
                <p className="text-sm text-muted-foreground">{item._count.clients} clientes</p>
              </div>
            }
          >
            <p>{item.user.email}</p>
            <p>{item.professionLabel}</p>
            <p>Plano {item.plan} · {formatBRL(price.get(item.plan) ?? 0)}/mês</p>
            <p>{item._count.clients} clientes</p>
            <p><Link className="font-bold text-primary" href={`/p/${item.slug}`}>Página pública</Link></p>
          </DetailSheet>
        ))}
      </div>
      <div className="mt-8 hidden overflow-hidden rounded-3xl border border-border bg-card md:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-3 font-bold">Nome</th>
              <th className="px-4 py-3 font-bold">Profissão</th>
              <th className="px-4 py-3 font-bold">Plano</th>
              <th className="px-4 py-3 font-bold">Clientes</th>
            </tr>
          </thead>
          <tbody>
            {professionals.map((item) => (
              <tr key={item.id} className="border-b border-border last:border-0">
                <td className="px-4 py-3"><span className="block font-bold">{item.user.name}</span><span className="text-muted-foreground">{item.user.email}</span></td>
                <td className="px-4 py-3">{item.professionLabel}</td>
                <td className="px-4 py-3">{item.plan} · {item.billingStatus}</td>
                <td className="px-4 py-3 tabular-nums">{item._count.clients}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <article className="rounded-3xl border border-border bg-card p-4">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</p>
      <p className="mt-2 text-3xl tabular-nums">{value}</p>
    </article>
  )
}
