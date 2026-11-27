import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { Logo } from "@/components/logo"
import { SlotPicker, type SlotGroup } from "@/components/slot-picker"
import { ThemeToggle } from "@/components/theme-toggle"
import { accessOf } from "@/lib/billing"
import { chargesEnabled } from "@/lib/payments/account"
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
  searchParams: Promise<{ nome?: string; email?: string; telefone?: string; servico?: string }>
}) {
  const { slug } = await params
  const query = await searchParams
  const today = saoPauloDate(new Date())
  const professional = await prisma.professional.findUnique({ where: { slug }, include: { user: true, services: { where: { active: true }, orderBy: { createdAt: "asc" } } } })
  if (!professional || !professional.published) notFound()
  const service = professional.services.find((item) => item.id === query.servico) ?? professional.services[0]
  const schedule = await loadSchedule(prisma, professional.id, today, addDays(today, 14), {
    sessionMinutes: service?.durationMinutes,
  })
  const open = accessOf(professional) === "full"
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
      <main className="mx-auto max-w-3xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <section className="overflow-hidden rounded-3xl border border-border bg-card">
          <div className="h-24" style={{ background: professional.accent }} />
          <div className="px-5 pb-6">
            {professional.photoUrl ? (
              <Image src={professional.photoUrl} alt={professional.user.name} width={64} height={64} unoptimized className="-mt-8 h-16 w-16 rounded-2xl object-cover shadow-sm" />
            ) : (
              <div className="-mt-8 grid h-16 w-16 place-items-center rounded-2xl bg-card font-serif text-xl shadow-sm" style={{ color: professional.accent }}>
                {initials(professional.user.name)}
              </div>
            )}
            <p className="mt-4 text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{professional.professionLabel} · {professional.city}</p>
            <h1 className="mt-1 font-serif text-4xl tracking-tight md:text-5xl">{professional.user.name}</h1>
            <p className="mt-3 text-lg">{professional.headline}</p>
            <p className="mt-4 max-w-prose leading-relaxed text-muted-foreground">{professional.bio}</p>
            <div className="mt-5 flex flex-wrap gap-2 text-sm">
              <span className="rounded-full bg-secondary px-3 py-1">{formatBRL(service?.priceCents ?? professional.sessionPriceCents)} · {service?.durationMinutes ?? professional.sessionMinutes} min{service ? ` · ${service.mode === "ONLINE" ? "online" : "presencial"}` : ""}</span>
              {professional.registry ? <span className="rounded-full bg-secondary px-3 py-1">{professional.registry}</span> : null}
            </div>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="font-serif text-3xl">Horários</h2>
          <p className="mt-2 text-sm text-muted-foreground">Ocupado significa que outra pessoa já ficou com aquele horário. A reserva trava o horário no mesmo instante, antes mesmo do Pix.</p>
          {professional.services.length > 1 ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {professional.services.map((item) => (
                <Link key={item.id} href={`/p/${professional.slug}?servico=${item.id}`} className={`inline-flex min-h-12 items-center rounded-full border px-4 text-sm font-bold ${item.id === service?.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
                  {item.name} · {formatBRL(item.priceCents)}
                </Link>
              ))}
            </div>
          ) : null}
          <p className="mt-3 text-sm text-muted-foreground">{professional.cancelPolicy}</p>
          <div className="mt-5">
            {open && !chargesEnabled(professional) ? (
              <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-sm">Esta agenda ainda não recebe pagamento. O profissional precisa conectar o Mercado Pago.</p>
            ) : open ? (
              <SlotPicker
                groups={groups}
                action={bookPublic}
                hidden={{ professionalId: professional.id, ...(service ? { serviceId: service.id } : {}) }}
                defaults={{ name: query.nome ?? "", email: query.email ?? "", phone: query.telefone ?? "" }}
                submitLabel="Reservar e pagar"
                requireConsent
              />
            ) : (
              <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-sm">A agenda está pausada no momento. Seus horários já marcados continuam valendo.</p>
            )}
          </div>
        </section>
      </main>
    </div>
  )
}
