"use client"

import { useState } from "react"
import { useActionState } from "react"
import { Alert } from "@/components/blocks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import type { ActionState } from "@/lib/action-state"
import { login, register } from "@/server/auth-actions"

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(login, {} as ActionState)
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="block space-y-1.5 text-sm">
        E-mail
        <Input name="email" type="email" autoComplete="email" required />
      </label>
      <label className="block space-y-1.5 text-sm">
        Senha
        <Input name="password" type="password" autoComplete="current-password" required />
      </label>
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Button className="w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  )
}

export function RegisterForm() {
  const [state, action, pending] = useActionState(register, {} as ActionState)
  return (
    <form action={action} className="space-y-4">
      <label className="block space-y-1.5 text-sm">
        Nome
        <Input name="name" required />
      </label>
      <label className="block space-y-1.5 text-sm">
        E-mail
        <Input name="email" type="email" required />
      </label>
      <label className="block space-y-1.5 text-sm">
        Senha
        <Input name="password" type="password" minLength={8} required />
      </label>
      <label className="block space-y-1.5 text-sm">
        Profissão
        <Select name="profession" defaultValue="PSYCHOLOGIST">
          <option value="NUTRITIONIST">Nutricionista</option>
          <option value="PSYCHOLOGIST">Psicólogo</option>
          <option value="TRAINER">Personal trainer</option>
        </Select>
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block space-y-1.5 text-sm">
          Cidade
          <Input name="city" defaultValue="São Paulo" required />
        </label>
        <label className="block space-y-1.5 text-sm">
          Valor da sessão
          <Input name="price" inputMode="decimal" placeholder="180,00" required />
        </label>
      </div>
      <label className="block space-y-1.5 text-sm">
        Link público
        <Input name="slug" placeholder="seu-nome" />
      </label>
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Button className="w-full" disabled={pending}>
        {pending ? "Criando…" : "Criar consultório"}
      </Button>
    </form>
  )
}

export function DemoLogin({
  users,
}: {
  users: { id: string; name: string; email: string; role: string; detail: string }[]
}) {
  const [error, setError] = useState("")
  const [pendingId, setPendingId] = useState("")
  const professionals = users.filter((user) => user.role === "PROFESSIONAL")
  const clients = users.filter((user) => user.role === "CLIENT")

  async function enter(userId: string) {
    setError("")
    setPendingId(userId)
    const response = await fetch("/api/auth/demo", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId }),
    })
    const data = (await response.json().catch(() => null)) as { redirect?: string; error?: string } | null
    if (!response.ok || !data?.redirect) {
      setPendingId("")
      setError(data?.error ?? "Não foi possível entrar no modo demo.")
      return
    }
    window.location.href = data.redirect
  }

  return (
    <div className="mt-8 rounded-2xl border border-border bg-card p-4">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">Modo demonstração</p>
      <p className="mt-1 text-sm text-muted-foreground">Um clique, sem senha. A senha comum, se quiser o formulário, é demo1234.</p>
      <Group title="Profissionais" users={professionals} pendingId={pendingId} onEnter={enter} />
      <Group title="Clientes" users={clients} pendingId={pendingId} onEnter={enter} />
      {error ? <Alert>{error}</Alert> : null}
    </div>
  )
}

function Group({
  title,
  users,
  pendingId,
  onEnter,
}: {
  title: string
  users: { id: string; name: string; email: string; detail: string }[]
  pendingId: string
  onEnter: (id: string) => void
}) {
  if (users.length === 0) return null
  return (
    <div className="mt-4">
      <p className="mb-2 text-sm font-medium">{title}</p>
      <div className="grid gap-2">
        {users.map((user) => (
          <button
            key={user.id}
            type="button"
            onClick={() => onEnter(user.id)}
            disabled={pendingId !== ""}
            className="flex min-h-11 w-full items-center justify-between gap-3 rounded-2xl border border-border px-3 py-3 text-left font-bold transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-accent hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 motion-reduce:hover:translate-y-0"
          >
            <span>
              <span className="block text-sm font-medium">{pendingId === user.id ? "Entrando…" : user.name}</span>
              <span className="block text-xs text-muted-foreground">{user.detail} · {user.email}</span>
            </span>
            <span className="text-xs text-primary">Entrar</span>
          </button>
        ))}
      </div>
    </div>
  )
}
