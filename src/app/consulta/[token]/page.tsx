import Link from "next/link"
import { notFound } from "next/navigation"
import { Alert, Notice } from "@/components/blocks"
import { CancelDialog } from "@/components/cancel-dialog"
import { Logo } from "@/components/logo"
import { SlotPicker, type SlotGroup } from "@/components/slot-picker"
import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { prisma } from "@/lib/db"
import { dayTitle, formatBRL, formatDateTime, formatTime } from "@/lib/format"
import { appointmentStatusLabel } from "@/lib/labels"
import { loadSchedule } from "@/lib/schedule"
import { addDays, saoPauloDate } from "@/lib/time"
import { cancelByToken, rescheduleByToken } from "@/server/booking-actions"

export const metadata = { title: "Sua sessão" }

export default async function ManagePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>
  searchParams: Promise<{ erro?: string; cancelada?: string; reagendada?: string }>
}) {
  const { token } = await params
  const query = await searchParams
  const appointment = await prisma.appointment.findUnique({
    where: { manageToken: token },
    include: {
      payment: true,
      client: { select: { name: true } },
      professional: { include: { user: true } },
    },
  })
  if (!appointment) notFound()
  const today = saoPauloDate(new Date())
  const schedule = await loadSchedule(prisma, appointment.professionalId, today, addDays(today, 14), {
    ignoreAppointmentId: appointment.id,
  })
  const groups: SlotGroup[] = (schedule?.days ?? []).map((day) => ({
    date: day.date,
    label: dayTitle(day.date),
    off: day.off,
    note: day.note,
    times: day.times.map((time) => ({ iso: time.startsAt.toISOString(), label: formatTime(time.startsAt), available: time.available })),
  }))
  const cancelled = appointment.status === "CANCELLED" || query.cancelada === "1"

  return (
    <div>
      <header className="mx-auto flex h-16 max-w-xl items-center justify-between px-4">
        <Link href={`/p/${appointment.professional.slug}`}><Logo /></Link>
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-xl px-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">{appointment.professional.professionLabel}</p>
        <h1 className="mt-2 font-serif text-4xl">Sua sessão com {appointment.professional.user.name}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Badge tone={appointment.status === "PENDING_PAYMENT" ? "warn" : "primary"}>{appointmentStatusLabel(appointment.status)}</Badge>
          <span className="text-sm text-muted-foreground">{formatDateTime(appointment.startsAt)} · {formatBRL(appointment.priceCents)}</span>
        </div>
        {query.erro ? <div className="mt-4"><Alert>{query.erro}</Alert></div> : null}
        {query.reagendada ? <div className="mt-4"><Notice>Horário atualizado.</Notice></div> : null}
        {cancelled ? <div className="mt-4"><Notice>Sessão cancelada. O horário voltou para a agenda.</Notice></div> : null}
        {appointment.payment?.status === "PENDING" && !cancelled ? (
          <Link href={`/pagamento/${appointment.payment.id}`} className="mt-6 inline-flex h-12 items-center rounded-full bg-cta px-4 text-sm font-bold text-cta-foreground">
            Pagar Pix
          </Link>
        ) : null}
        {!cancelled && appointment.status !== "COMPLETED" ? (
          <section className="mt-8">
            <h2 className="font-serif text-2xl">Escolher outro horário</h2>
            <div className="mt-4">
              <SlotPicker groups={groups} action={rescheduleByToken} hidden={{ manageToken: token }} submitLabel="Reagendar" />
            </div>
            <div className="mt-4">
              <CancelDialog action={cancelByToken} token={token} label="Cancelar sessão" />
            </div>
          </section>
        ) : null}
        <p className="mt-8 text-sm text-muted-foreground">Olá, {appointment.client.name.split(" ")[0]}. Guarde este link para mudar a sessão sem criar outra conta.</p>
      </main>
    </div>
  )
}
