import Link from "next/link"
import { notFound } from "next/navigation"
import { Logo } from "@/components/logo"
import { SlotPicker, type SlotGroup } from "@/components/slot-picker"
import { ThemeToggle } from "@/components/theme-toggle"
import { prisma } from "@/lib/db"
import { dayTitle, formatBRL, formatTime, initials } from "@/lib/format"
import { loadSchedule } from "@/lib/schedule"
import { addDays, saoPauloDate } from "@/lib/time"
import { bookPublic } from "@/server/booking-actions"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const professional = await prisma.professional.findUnique({ where: { slug }, include: { user: true } })
  return { title: professional ? professional.user.name : "Profissional" }
}

export default async function PublicPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ nome?: string; email?: string; telefone?: string }>
}) {
  const { slug } = await params
  const query = await searchParams
  const today = saoPauloDate(new Date())
  const professional = await prisma.professional.findUnique({ where: { slug }, include: { user: true } })
  if (!professional) notFound()
  const schedule = await loadSchedule(prisma, professional.id, today, addDays(today, 14))
  const groups: SlotGroup[] = (schedule?.days ?? []).map((day) => ({
    date: day.date,
    label: dayTitle(day.date),
    off: day.off,
    note: day.note,
    times: day.times.map((time) => ({
      iso: time.startsAt.toISOString(),
      label: formatTime(time.startsAt),
      available: time.available,
    })),
  }))

  return (
    <div>
      <header className="mx-auto flex h-16 max-w-3xl items-center justify-between px-4">
        <Link href="/"><Logo /></Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-3xl px-4 pb-16">
        <section className="overflow-hidden rounded-3xl border border-border bg-card">
          <div className="h-24" style={{ background: professional.accent }} />
          <div className="px-5 pb-6">
            <div className="-mt-8 grid h-16 w-16 place-items-center rounded-2xl bg-card font-serif text-xl shadow-sm" style={{ color: professional.accent }}>
              {initials(professional.user.name)}
            </div>
            <p className="mt-4 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{professional.professionLabel} · {professional.city}</p>
            <h1 className="mt-1 font-serif text-4xl tracking-tight md:text-5xl">{professional.user.name}</h1>
            <p className="mt-3 text-lg">{professional.headline}</p>
            <p className="mt-4 max-w-prose leading-relaxed text-muted-foreground">{professional.bio}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-secondary px-3 py-1">{formatBRL(professional.sessionPriceCents)} · {professional.sessionMinutes} min</span>
              {professional.registry ? <span className="rounded-full bg-secondary px-3 py-1">{professional.registry}</span> : null}
            </div>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="font-serif text-3xl">Horários</h2>
          <p className="mt-2 text-sm text-muted-foreground">Ocupado significa que outra pessoa já ficou com aquele horário. A reserva trava o horário no mesmo instante, antes mesmo do Pix.</p>
          <div className="mt-5">
            <SlotPicker
              groups={groups}
              action={bookPublic}
              hidden={{ professionalId: professional.id }}
              defaults={{ name: query.nome ?? "", email: query.email ?? "", phone: query.telefone ?? "" }}
              submitLabel="Reservar e gerar Pix"
            />
          </div>
        </section>
      </main>
    </div>
  )
}
