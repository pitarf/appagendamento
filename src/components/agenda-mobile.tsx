"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Plus } from "lucide-react"
import { DetailSheet } from "@/components/detail-sheet"
import { BookDayForm } from "@/components/pro-forms"
import { CancelDialog } from "@/components/cancel-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { cancelOwnAppointment, completeOwnAppointment } from "@/server/pro-actions"

export type AgendaChip = { date: string; href: string; weekday: string; day: string; active: boolean }

export type AgendaItem = {
  id: string
  time: string
  name: string
  price: string
  status: string
  tone: "neutral" | "ok" | "warn" | "primary"
  clientId: string
  pixHref: string | null
  manageHref: string
  canComplete: boolean
  canCancel: boolean
}

export function AgendaMobile({
  prevHref,
  nextHref,
  chips,
  off,
  note,
  items,
  free,
  clients,
}: {
  prevHref: string
  nextHref: string
  chips: AgendaChip[]
  off: boolean
  note: string
  items: AgendaItem[]
  free: { iso: string; label: string }[]
  clients: { id: string; name: string }[]
}) {
  const router = useRouter()
  const startX = useRef(0)
  const [open, setOpen] = useState(false)
  const [preset, setPreset] = useState(free[0]?.iso ?? "")

  function openAt(iso: string) {
    setPreset(iso)
    setOpen(true)
  }

  return (
    <div className="lg:hidden">
      <nav aria-label="Dias da semana" className="grid grid-cols-7 gap-1">
        {chips.map((chip) => (
          <Link
            key={chip.date}
            href={chip.href}
            aria-current={chip.active ? "date" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center rounded-2xl border text-xs font-bold ${chip.active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"}`}
          >
            <span className="uppercase opacity-80">{chip.weekday}</span>
            <span className="text-sm">{chip.day}</span>
          </Link>
        ))}
      </nav>

      <div
        className="mt-4 space-y-2"
        onTouchStart={(event) => {
          startX.current = event.changedTouches[0]?.clientX ?? 0
        }}
        onTouchEnd={(event) => {
          const dx = (event.changedTouches[0]?.clientX ?? 0) - startX.current
          if (dx > 70) router.push(prevHref)
          if (dx < -70) router.push(nextHref)
        }}
      >
        {off ? <p className="rounded-3xl bg-secondary px-4 py-6 text-sm">Folga{note ? ` · ${note}` : ""}. Esse dia não recebe reservas.</p> : null}
        {items.map((item) => (
          <DetailSheet
            key={item.id}
            title={`${item.time} · ${item.name}`}
            summary={
              <div className="flex min-h-12 items-center gap-3">
                <p className="w-14 shrink-0 text-lg font-bold tabular-nums">{item.time}</p>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{item.name}</p>
                  <p className="text-sm text-muted-foreground">{item.price}</p>
                </div>
                <Badge tone={item.tone}>{item.status}</Badge>
              </div>
            }
          >
            <p className="text-sm text-muted-foreground">{item.status} · {item.price}</p>
            <Button asChild><Link href={`/clientes/${item.clientId}`}>Abrir ficha</Link></Button>
            {item.pixHref ? <Button asChild variant="outline"><Link href={item.pixHref}>Abrir Pix</Link></Button> : null}
            <Button asChild variant="outline"><Link href={item.manageHref}>Link do cliente</Link></Button>
            {item.canComplete ? (
              <form action={completeOwnAppointment}>
                <input type="hidden" name="appointmentId" value={item.id} />
                <Button type="submit" variant="secondary">Concluir sessão</Button>
              </form>
            ) : null}
            {item.canCancel ? <CancelDialog action={cancelOwnAppointment} appointmentId={item.id} /> : null}
          </DetailSheet>
        ))}
        {free.map((time) => (
          <button
            key={time.iso}
            type="button"
            onClick={() => openAt(time.iso)}
            className="flex min-h-14 w-full items-center justify-between rounded-3xl border border-dashed border-primary/40 bg-secondary/60 px-4 text-left"
          >
            <span className="text-lg font-bold tabular-nums">{time.label}</span>
            <span className="text-sm font-bold text-primary">Livre · agendar</span>
          </button>
        ))}
        {items.length === 0 && free.length === 0 && !off ? <p className="text-sm text-muted-foreground">Nenhuma sessão neste dia.</p> : null}
      </div>

      {free.length > 0 && clients.length > 0 ? (
        <>
          <button
            type="button"
            onClick={() => openAt(free[0].iso)}
            className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-cta px-5 text-sm font-bold text-cta-foreground shadow-lg md:bottom-6"
          >
            <Plus className="h-5 w-5" aria-hidden />
            Novo
          </button>
          {open
            ? createPortal(
                <div className="fixed inset-0 z-[80]">
                  <button type="button" className="absolute inset-0 bg-[#10211e]/40" aria-label="Fechar agendamento" onClick={() => setOpen(false)} />
                  <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-card p-4" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
                    <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border" />
                    <BookDayForm key={preset} times={free} clients={clients} defaultStartsAt={preset} />
                  </div>
                </div>,
                document.body,
              )
            : null}
        </>
      ) : null}
    </div>
  )
}
