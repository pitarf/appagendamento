"use client"

import { useActionState, useState } from "react"
import { createPortal } from "react-dom"
import { Alert, Field, Notice } from "@/components/blocks"
import { StickySubmit } from "@/components/sticky-submit"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import type { ActionState } from "@/lib/action-state"
import { WEEKDAYS } from "@/lib/labels"
import {
  addException,
  bookForClient,
  createClient,
  createPackage,
  saveAvailability,
  saveProfile,
  updateClient,
} from "@/server/pro-actions"
import { confirmMockPayment } from "@/server/booking-actions"

function DayHours({
  day,
  initial,
}: {
  day: { id: number; long: string }
  initial: Record<string, { on: boolean; start: string; end: string }>
}) {
  const isOpen = [1, 2].some((period) => initial[`${day.id}-${period}`]?.on)
  const [open, setOpen] = useState(isOpen)
  return (
    <details open={open} onToggle={(event) => setOpen(event.currentTarget.open)} className="rounded-3xl border border-border bg-card">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 py-3 font-bold">
        {day.long}
        <span className="text-sm font-bold text-muted-foreground">{isOpen ? "Aberto" : "Folga"}</span>
      </summary>
      <div className="grid gap-3 px-4 pb-4 md:grid-cols-2">
        {[1, 2].map((period) => {
          const key = `${day.id}-${period}`
          const value = initial[key] ?? { on: false, start: period === 1 ? "09:00" : "14:00", end: period === 1 ? "12:00" : "18:00" }
          return (
            <div key={period} className="rounded-2xl bg-secondary/50 p-3">
              <label className="flex min-h-11 items-center gap-3 text-sm font-bold">
                <input type="checkbox" name={`d${day.id}p${period}`} defaultChecked={value.on} className="h-6 w-6 accent-current" />
                Período {period}
              </label>
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Input type="time" name={`d${day.id}p${period}s`} defaultValue={value.start} aria-label={`${day.long} período ${period} início`} />
                <Input type="time" name={`d${day.id}p${period}e`} defaultValue={value.end} aria-label={`${day.long} período ${period} fim`} />
              </div>
            </div>
          )
        })}
      </div>
    </details>
  )
}

function Feedback({ state }: { state: ActionState }) {
  if (state.error) return <Alert>{state.error}</Alert>
  if (state.ok) return <Notice>{state.ok}</Notice>
  return null
}

export function AvailabilityForm({
  initial,
  sessionMinutes,
}: {
  sessionMinutes: number
  initial: Record<string, { on: boolean; start: string; end: string }>
}) {
  const [state, action, pending] = useActionState(saveAvailability, {} as ActionState)
  return (
    <form action={action} className="space-y-3">
      {WEEKDAYS.map((day) => (
        <DayHours key={day.id} day={day} initial={initial} />
      ))}
      <p className="text-xs text-muted-foreground">Cada período precisa caber sessões de {sessionMinutes} minutos.</p>
      <Feedback state={state} />
      <StickySubmit>
        <Button disabled={pending}>{pending ? "Salvando…" : "Salvar grade"}</Button>
      </StickySubmit>
    </form>
  )
}

export function ExceptionForm() {
  const [state, action, pending] = useActionState(addException, {} as ActionState)
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-serif text-2xl">Folga ou bloqueio</h2>
      <Field label="Data">
        <Input type="date" name="date" required />
      </Field>
      <Field label="Tipo">
        <Select name="kind" defaultValue="OFF">
          <option value="OFF">Folga o dia inteiro</option>
          <option value="BLOCK">Bloquear um intervalo</option>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label="Das">
          <Input type="time" name="start" />
        </Field>
        <Field label="Até">
          <Input type="time" name="end" />
        </Field>
      </div>
      <Field label="Nota">
        <Input name="note" placeholder="Congresso, feriado, encaixe pessoal" />
      </Field>
      <Feedback state={state} />
      <Button disabled={pending}>{pending ? "Salvando…" : "Adicionar"}</Button>
    </form>
  )
}

export function ClientCreateEntry({ disabled }: { disabled: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="hidden lg:block">
        <ClientCreateForm disabled={disabled} />
      </div>
      <div className="lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed inset-x-3 z-40 h-12 rounded-full bg-cta text-sm font-bold text-cta-foreground shadow-lg"
          style={{ bottom: "calc(4.25rem + env(safe-area-inset-bottom))" }}
        >
          Novo cliente
        </button>
        {open
          ? createPortal(
              <div className="fixed inset-0 z-[80]">
                <button type="button" className="absolute inset-0 bg-[#10211e]/40" aria-label="Fechar cadastro" onClick={() => setOpen(false)} />
                <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-card p-4" style={{ paddingBottom: "calc(1.25rem + env(safe-area-inset-bottom))" }}>
                  <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-border" />
                  <ClientCreateForm disabled={disabled} sticky={false} />
                </div>
              </div>,
              document.body,
            )
          : null}
      </div>
    </>
  )
}

export function ClientCreateForm({ disabled, sticky = true }: { disabled: boolean; sticky?: boolean }) {
  const [state, action, pending] = useActionState(createClient, {} as ActionState)
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-serif text-2xl">Novo cliente</h2>
      <Field label="Nome">
        <Input name="name" required disabled={disabled} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="E-mail">
          <Input name="email" type="email" inputMode="email" autoComplete="email" disabled={disabled} />
        </Field>
        <Field label="Telefone">
          <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" disabled={disabled} />
        </Field>
      </div>
      <Field label="Valor desta pessoa" hint="Em branco, usa o valor padrão da sessão.">
        <Input name="price" inputMode="decimal" placeholder="160,00" disabled={disabled} />
      </Field>
      <Field label="Anotações privadas" hint="Só você vê. Não aparecem no link público nem na área do cliente.">
        <Textarea name="privateNotes" disabled={disabled} />
      </Field>
      <Feedback state={state} />
      {sticky ? (
        <StickySubmit>
          <Button disabled={pending || disabled}>{disabled ? "Limite do plano atingido" : pending ? "Salvando…" : "Cadastrar"}</Button>
        </StickySubmit>
      ) : (
        <Button className="w-full" disabled={pending || disabled}>{disabled ? "Limite do plano atingido" : pending ? "Salvando…" : "Cadastrar"}</Button>
      )}
    </form>
  )
}

export function ClientEditForm({
  client,
  defaultPrice,
}: {
  defaultPrice: string
  client: { id: string; name: string; email: string; phone: string; price: string; privateNotes: string }
}) {
  const [state, action, pending] = useActionState(updateClient, {} as ActionState)
  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="id" value={client.id} />
      <Field label="Nome">
        <Input name="name" defaultValue={client.name} required />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="E-mail">
          <Input name="email" type="email" inputMode="email" autoComplete="email" defaultValue={client.email} />
        </Field>
        <Field label="Telefone">
          <Input name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={client.phone} />
        </Field>
      </div>
      <Field label="Valor desta pessoa" hint={`Em branco, cobra o padrão de ${defaultPrice}.`}>
        <Input name="price" inputMode="decimal" defaultValue={client.price} placeholder={defaultPrice} />
      </Field>
      <Field label="Anotações privadas" hint="Visíveis só para você. O cliente não recebe este texto em nenhum link.">
        <Textarea name="privateNotes" defaultValue={client.privateNotes} className="bg-secondary/40" />
      </Field>
      <Feedback state={state} />
      <StickySubmit>
        <Button disabled={pending}>{pending ? "Salvando…" : "Salvar ficha"}</Button>
      </StickySubmit>
    </form>
  )
}

export function BookDayForm({
  times,
  clients,
  defaultStartsAt,
}: {
  times: { iso: string; label: string }[]
  clients: { id: string; name: string }[]
  defaultStartsAt?: string
}) {
  const [state, action, pending] = useActionState(bookForClient, {} as ActionState)
  if (times.length === 0 || clients.length === 0) return null
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-border bg-card p-4">
      <h2 className="font-serif text-2xl">Encaixar sessão</h2>
      <Field label="Horário livre">
        <Select name="startsAt" defaultValue={defaultStartsAt && times.some((time) => time.iso === defaultStartsAt) ? defaultStartsAt : times[0]?.iso}>
          {times.map((time) => (
            <option key={time.iso} value={time.iso}>
              {time.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Cliente">
        <Select name="clientId" defaultValue={clients[0]?.id}>
          {clients.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Pagamento">
        <Select name="settlement" defaultValue="pix">
          <option value="pix">Gerar Pix</option>
          <option value="paid">Já foi pago no consultório</option>
        </Select>
      </Field>
      <Feedback state={state} />
      <Button disabled={pending}>{pending ? "Agendando…" : "Agendar"}</Button>
    </form>
  )
}

export function ProfileForm({
  values,
}: {
  values: {
    name: string
    headline: string
    bio: string
    city: string
    registry: string
    walletId: string
    slug: string
    price: string
    sessionMinutes: number
  }
}) {
  const [state, action, pending] = useActionState(saveProfile, {} as ActionState)
  return (
    <form action={action} className="grid gap-3">
      <Field label="Nome">
        <Input name="name" defaultValue={values.name} required />
      </Field>
      <Field label="Frase da página pública">
        <Input name="headline" defaultValue={values.headline} />
      </Field>
      <Field label="Apresentação">
        <Textarea name="bio" defaultValue={values.bio} />
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cidade">
          <Input name="city" defaultValue={values.city} />
        </Field>
        <Field label="Registro profissional">
          <Input name="registry" defaultValue={values.registry} />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Valor da sessão" hint="Em reais.">
          <Input name="price" inputMode="decimal" defaultValue={values.price} required />
        </Field>
        <Field label="Duração">
          <Select name="sessionMinutes" defaultValue={String(values.sessionMinutes)}>
            <option value="40">40 minutos</option>
            <option value="50">50 minutos</option>
            <option value="60">60 minutos</option>
          </Select>
        </Field>
      </div>
      <Field label="Link público" hint="liora.app/p/seu-link">
        <Input name="slug" defaultValue={values.slug} required />
      </Field>
      <Field label="Carteira Asaas" hint="walletId para o split. Sem ele, o sandbox registra a divisão, mas o dinheiro ainda não sai da conta da plataforma.">
        <Input name="walletId" defaultValue={values.walletId} placeholder="wallet_..." />
      </Field>
      <Feedback state={state} />
      <StickySubmit>
        <Button disabled={pending}>{pending ? "Salvando…" : "Salvar perfil"}</Button>
      </StickySubmit>
    </form>
  )
}

export function PackageForm({ clientId }: { clientId: string }) {
  const [state, action, pending] = useActionState(createPackage, {} as ActionState)
  return (
    <form action={action} className="grid gap-3 rounded-2xl border border-border bg-card p-4">
      <input type="hidden" name="clientId" value={clientId} />
      <h2 className="font-serif text-2xl">Pacote mensal</h2>
      <p className="text-sm text-muted-foreground">Cria uma cobrança recorrente no provedor. No sandbox, nada é enviado a um banco.</p>
      <Field label="Nome">
        <Input name="title" placeholder="Acompanhamento mensal" required />
      </Field>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Valor mensal">
          <Input name="monthly" inputMode="decimal" placeholder="720,00" required />
        </Field>
        <Field label="Sessões">
          <Input name="sessions" type="number" inputMode="numeric" min={1} max={30} defaultValue={4} required />
        </Field>
        <Field label="Próximo vencimento">
          <Input name="nextDue" type="date" required />
        </Field>
      </div>
      <Feedback state={state} />
      <Button disabled={pending}>{pending ? "Criando…" : "Criar recorrência"}</Button>
    </form>
  )
}

export function PayButton({ paymentId }: { paymentId: string }) {
  const [state, action, pending] = useActionState(confirmMockPayment, {} as ActionState)
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="paymentId" value={paymentId} />
      <Feedback state={state} />
      <Button disabled={pending}>{pending ? "Confirmando…" : "Confirmar pagamento sandbox"}</Button>
    </form>
  )
}
