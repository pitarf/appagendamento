"use client"

import { useActionState, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Alert } from "@/components/blocks"
import { StickySubmit } from "@/components/sticky-submit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ActionState } from "@/lib/action-state"
import { cn } from "@/lib/utils"

export type SlotGroup = {
  date: string
  label: string
  off: boolean
  note: string
  times: { iso: string; label: string; available: boolean }[]
}

export function SlotPicker({
  groups,
  action,
  hidden,
  defaults,
  submitLabel,
  requireConsent,
}: {
  groups: SlotGroup[]
  action: (state: ActionState, data: FormData) => Promise<ActionState>
  hidden: Record<string, string>
  defaults?: { name?: string; email?: string; phone?: string }
  submitLabel: string
  requireConsent?: boolean
}) {
  const router = useRouter()
  const first = groups.find((group) => group.times.some((time) => time.available)) ?? groups[0]
  const [date, setDate] = useState(first?.date ?? "")
  const selected = groups.find((group) => group.date === date) ?? groups[0]
  const [iso, setIso] = useState(selected?.times.find((time) => time.available)?.iso ?? "")
  const [state, formAction, pending] = useActionState(action, {} as ActionState)

  useEffect(() => {
    if (state.error) router.refresh()
  }, [state.error, router])

  if (!selected) {
    return <p className="rounded-2xl border border-dashed border-border bg-card px-4 py-8 text-sm text-muted-foreground">Nenhum horário livre nas próximas duas semanas.</p>
  }

  return (
    <form action={formAction} className="space-y-5">
      {Object.entries(hidden).map(([key, value]) => (
        <input key={key} type="hidden" name={key} value={value} />
      ))}
      <input type="hidden" name="startsAt" value={iso} />
      <div
        className="flex flex-wrap gap-2"
        onTouchStart={(event) => {
          ;(event.currentTarget as HTMLDivElement).dataset.x = String(event.changedTouches[0]?.clientX ?? 0)
        }}
        onTouchEnd={(event) => {
          const start = Number((event.currentTarget as HTMLDivElement).dataset.x ?? 0)
          const dx = (event.changedTouches[0]?.clientX ?? 0) - start
          const index = groups.findIndex((group) => group.date === selected.date)
          const next = dx < -70 ? groups[index + 1] : dx > 70 ? groups[index - 1] : null
          if (!next) return
          setDate(next.date)
          setIso(next.times.find((time) => time.available)?.iso ?? "")
        }}
      >
        {groups.map((group) => (
          <button
            key={group.date}
            type="button"
            onClick={() => {
              setDate(group.date)
              setIso(group.times.find((time) => time.available)?.iso ?? "")
            }}
            className={cn(
              "min-h-12 rounded-2xl border px-3 py-2 text-left text-sm font-bold shadow-sm",
              group.date === selected.date ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
            )}
          >
            <span className="block max-w-36 truncate">{group.label}</span>
            <span className="block text-xs opacity-80">{group.off ? "Folga" : `${group.times.filter((time) => time.available).length} livres`}</span>
          </button>
        ))}
      </div>
      {selected.off ? (
        <p className="rounded-2xl bg-secondary px-4 py-6 text-sm">Folga{selected.note ? ` · ${selected.note}` : ""}. Esse dia não recebe reservas.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {selected.times.map((time) => (
            <button
              key={time.iso}
              type="button"
              disabled={!time.available}
              aria-label={time.available ? time.label : `${time.label} ocupado`}
              onClick={() => setIso(time.iso)}
              className={cn(
                "h-14 rounded-2xl border text-base font-bold transition-[transform,background-color,border-color,box-shadow] duration-200 motion-reduce:transition-none",
                !time.available && "cursor-not-allowed border-border bg-secondary text-muted-foreground line-through",
                time.available && time.iso === iso && "border-primary bg-primary text-primary-foreground shadow-sm",
                time.available && time.iso !== iso && "border-border bg-card hover:-translate-y-0.5 hover:border-primary hover:shadow-md motion-reduce:hover:translate-y-0",
              )}
            >
              {time.label}
            </button>
          ))}
        </div>
      )}
      {defaults ? (
        <div className="grid gap-3">
          <label className="space-y-1.5 text-sm">
            Seu nome
            <Input name="name" defaultValue={defaults.name} required />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="space-y-1.5 text-sm">
              WhatsApp
              <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={defaults.phone} required />
            </label>
            <label className="space-y-1.5 text-sm">
              E-mail
              <Input name="email" type="email" inputMode="email" autoComplete="email" defaultValue={defaults.email} required />
            </label>
          </div>
        </div>
      ) : null}
      {requireConsent ? (
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input type="checkbox" name="consent" required className="mt-1 h-4 w-4" />
          <span>
            Aceito os <a className="text-primary" href="/termos">termos</a> e a <a className="text-primary" href="/privacidade">política de privacidade</a>, e autorizo o uso dos meus dados para esta reserva.
          </span>
        </label>
      ) : null}
      {state.error ? <Alert>{state.error}</Alert> : null}
      <StickySubmit aboveNav={false}>
        <Button disabled={pending || !iso}>{pending ? "Salvando…" : submitLabel}</Button>
      </StickySubmit>
    </form>
  )
}
