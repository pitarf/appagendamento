import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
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
    <main className="mx-auto min-h-dvh max-w-5xl px-4 py-8">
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
      <ul className="mt-8 divide-y divide-border overflow-hidden rounded-3xl border border-border bg-card">
        {professionals.length === 0 ? <li className="px-4 py-8 text-sm text-muted-foreground">Nenhum profissional ainda.</li> : null}
        {professionals.map((item) => (
          <li key={item.id} className="grid gap-1 px-4 py-3 text-sm sm:grid-cols-[1.4fr_0.8fr_0.6fr_0.6fr] sm:items-center">
            <span><span className="block font-bold">{item.user.name}</span><span className="text-muted-foreground">{item.user.email}</span></span>
            <span>{item.professionLabel}</span>
            <span>{item.plan} · {item.billingStatus}</span>
            <span className="tabular-nums">{item._count.clients} clientes</span>
          </li>
        ))}
      </ul>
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
