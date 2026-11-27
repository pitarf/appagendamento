import Link from "next/link"
import { AgendaMobile, type AgendaItem } from "@/components/agenda-mobile"
import { Alert, PageHeader } from "@/components/blocks"
import { BookDayForm } from "@/components/pro-forms"
import { CancelDialog } from "@/components/cancel-dialog"
import { Badge } from "@/components/ui/badge"
import { formatBRL, formatTime, dayTitle } from "@/lib/format"
import { appointmentStatusLabel } from "@/lib/labels"
import { requestOrigin } from "@/lib/origin"
import { loadSchedule } from "@/lib/schedule"
import { requireProfessional } from "@/lib/session"
import { addDays, saoPauloDate, TZ, weekdayOf, zonedTimeToUtc } from "@/lib/time"
import { prisma } from "@/lib/db"
import { cancelOwnAppointment, completeOwnAppointment } from "@/server/pro-actions"
import { cn } from "@/lib/utils"

export const metadata = { title: "Agenda" }

function mondayOf(dateStr: string) {
  const weekday = weekdayOf(dateStr)
  return addDays(dateStr, weekday === 0 ? -6 : 1 - weekday)
}

function tone(status: string) {
  if (status === "CONFIRMED") return "primary" as const
  if (status === "COMPLETED") return "ok" as const
  if (status === "PENDING_PAYMENT") return "warn" as const
  return "neutral" as const
}

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ data?: string; visao?: string; erro?: string }> }) {
  const query = await searchParams
  const { professional } = await requireProfessional()
  const today = saoPauloDate(new Date())
  const data = query.data && /^\d{4}-\d{2}-\d{2}$/.test(query.data) ? query.data : today
  const visao = query.visao === "semana" ? "semana" : "dia"
  const start = visao === "semana" ? mondayOf(data) : data
  const end = visao === "semana" ? addDays(start, 6) : data
  const loaded = await loadSchedule(prisma, professional.id, start, end)
  const clients = await prisma.client.findMany({
    where: { professionalId: professional.id, archived: false },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  })
  const origin = await requestOrigin()
  const days = Array.from({ length: visao === "semana" ? 7 : 1 }, (_, index) => addDays(start, index))
  const href = (date: string, view = visao) => `/agenda?data=${date}&visao=${view}`

  return (
    <div>
      <PageHeader kicker="Agenda" title={visao === "semana" ? "Semana" : dayTitle(data)} description="Um horário ocupado sai da grade de todo mundo. Cancelar devolve o horário." />
      {query.erro ? <div className="mb-4"><Alert>{query.erro}</Alert></div> : null}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full border border-border bg-card p-1">
          <Link href={href(data, "dia")} className={cn("inline-flex h-11 items-center rounded-full px-4 text-sm font-bold", visao === "dia" ? "bg-primary text-primary-foreground" : "")}>Dia</Link>
          <Link href={href(data, "semana")} className={cn("inline-flex h-11 items-center rounded-full px-4 text-sm font-bold", visao === "semana" ? "bg-primary text-primary-foreground" : "")}>Semana</Link>
        </div>
        <Link href={href(addDays(data, visao === "semana" ? -7 : -1))} className="inline-flex h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-bold shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0">Anterior</Link>
        <Link href={href(today)} className="inline-flex h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-bold shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0">Hoje</Link>
        <Link href={href(addDays(data, visao === "semana" ? 7 : 1))} className="inline-flex h-11 items-center rounded-full border border-border bg-card px-4 text-sm font-bold shadow-sm transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0">Próximo</Link>
      </div>

      {visao === "dia" ? (
        <>
          <AgendaMobile
            prevHref={href(addDays(data, -1))}
            nextHref={href(addDays(data, 1))}
            chips={Array.from({ length: 7 }, (_, index) => addDays(mondayOf(data), index)).map((date) => {
              const at = zonedTimeToUtc(date, 12 * 60)
              return {
                date,
                href: href(date, "dia"),
                weekday: new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "narrow" }).format(at).replace(".", ""),
                day: new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "numeric" }).format(at),
                active: date === data,
              }
            })}
            off={Boolean(loaded?.days.find((day) => day.date === data)?.off)}
            note={loaded?.days.find((day) => day.date === data)?.note ?? ""}
            items={dayItems(data, loaded, origin)}
            free={(loaded?.days.find((day) => day.date === data)?.times ?? []).filter((time) => time.available).map((time) => ({ iso: time.startsAt.toISOString(), label: formatTime(time.startsAt) }))}
            clients={clients}
          />
          <div className="hidden lg:block">
            <DayColumn date={data} loaded={loaded} clients={clients} origin={origin} />
          </div>
        </>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {days.map((date) => (
            <WeekColumn key={date} date={date} loaded={loaded} today={today} />
          ))}
        </div>
      )}
    </div>
  )
}

function dayItems(date: string, loaded: Awaited<ReturnType<typeof loadSchedule>>, origin: string): AgendaItem[] {
  return (loaded?.appointments ?? [])
    .filter((appointment) => saoPauloDate(appointment.startsAt) === date)
    .map((appointment) => ({
      id: appointment.id,
      time: formatTime(appointment.startsAt),
      name: appointment.client.name,
      price: formatBRL(appointment.priceCents),
      status: appointmentStatusLabel(appointment.status),
      tone: tone(appointment.status),
      clientId: appointment.clientId,
      pixHref: appointment.payment?.status === "PENDING" ? `/pagamento/${appointment.payment.id}` : null,
      manageHref: `${origin}/consulta/${appointment.manageToken}`,
      canComplete: appointment.status === "CONFIRMED",
      canCancel: appointment.status !== "COMPLETED",
    }))
}

function DayColumn({
  date,
  loaded,
  clients,
  origin,
}: {
  date: string
  clients: { id: string; name: string }[]
  origin: string
  loaded: Awaited<ReturnType<typeof loadSchedule>>
}) {
  const day = loaded?.days.find((item) => item.date === date)
  const appointments = (loaded?.appointments ?? []).filter((appointment) => saoPauloDate(appointment.startsAt) === date)
  const free = (day?.times ?? []).filter((time) => time.available).map((time) => ({ iso: time.startsAt.toISOString(), label: formatTime(time.startsAt) }))

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
      <div className="space-y-2">
        {day?.off ? <p className="rounded-2xl bg-secondary px-4 py-3 text-sm">Folga{day.note ? ` · ${day.note}` : ""}.</p> : null}
        {appointments.map((appointment) => (
          <article key={appointment.id} className="rounded-2xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-medium">{formatTime(appointment.startsAt)} · {appointment.client.name}</p>
                <p className="text-sm text-muted-foreground">{formatBRL(appointment.priceCents)}</p>
              </div>
              <Badge tone={tone(appointment.status)}>{appointmentStatusLabel(appointment.status)}</Badge>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/clientes/${appointment.clientId}`} className="text-sm text-primary">Ficha</Link>
              {appointment.payment?.status === "PENDING" ? <Link href={`/pagamento/${appointment.payment.id}`} className="text-sm text-primary">Pix</Link> : null}
              <Link href={`${origin}/consulta/${appointment.manageToken}`} className="text-sm text-primary">Link do cliente</Link>
              {appointment.status === "CONFIRMED" ? (
                <form action={completeOwnAppointment}>
                  <input type="hidden" name="appointmentId" value={appointment.id} />
                  <button className="text-sm text-primary" type="submit">Concluir</button>
                </form>
              ) : null}
              {appointment.status !== "COMPLETED" ? <CancelDialog action={cancelOwnAppointment} appointmentId={appointment.id} /> : null}
            </div>
          </article>
        ))}
        {appointments.length === 0 && !day?.off ? <p className="text-sm text-muted-foreground">Nenhuma sessão neste dia.</p> : null}
        {free.length > 0 ? <p className="text-sm text-muted-foreground">{free.length} horários livres neste dia.</p> : null}
      </div>
      <BookDayForm times={free} clients={clients} />
    </div>
  )
}

function WeekColumn({
  date,
  today,
  loaded,
}: {
  date: string
  today: string
  loaded: Awaited<ReturnType<typeof loadSchedule>>
}) {
  const day = loaded?.days.find((item) => item.date === date)
  const appointments = (loaded?.appointments ?? []).filter((appointment) => saoPauloDate(appointment.startsAt) === date)
  const free = day?.times.filter((time) => time.available).length ?? 0
  return (
    <section className={cn("min-w-0 rounded-2xl border border-border bg-card p-3", date === today && "border-primary")}>
      <Link href={`/agenda?data=${date}&visao=dia`} className="block">
        <p className="text-sm font-medium">{dayTitle(date)}</p>
      </Link>
      {day?.off ? <p className="mt-2 text-xs text-muted-foreground">Folga</p> : <p className="mt-2 text-xs text-muted-foreground">{free} livres</p>}
      <ul className="mt-2 space-y-2">
        {appointments.map((appointment) => (
          <li key={appointment.id} className="rounded-xl bg-secondary px-2 py-1.5 text-xs">
            <span className="block font-medium">{formatTime(appointment.startsAt)} {appointment.client.name.split(" ")[0]}</span>
            <span className="text-muted-foreground">{appointmentStatusLabel(appointment.status)}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}
