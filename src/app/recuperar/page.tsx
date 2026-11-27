"use client"

import { useActionState } from "react"
import Link from "next/link"
import { Alert, Notice } from "@/components/blocks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ActionState } from "@/lib/action-state"
import { requestPasswordReset } from "@/server/auth-actions"

export default function RecoverPage() {
  const [state, action, pending] = useActionState(requestPasswordReset, {} as ActionState)
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-4xl">Recuperar senha</h1>
      <p className="mt-2 text-sm text-muted-foreground">Enviamos um link se a conta existir.</p>
      <form action={action} className="mt-6 space-y-3">
        <Input name="email" type="email" required placeholder="voce@email.com" />
        {state.error ? <Alert>{state.error}</Alert> : null}
        {state.ok ? <Notice>{state.ok.startsWith("http") ? `Ambiente local: ${state.ok}` : state.ok}</Notice> : null}
        <Button disabled={pending}>{pending ? "Enviando…" : "Enviar link"}</Button>
      </form>
      <Link href="/entrar" className="mt-4 inline-block text-sm text-primary">Voltar</Link>
    </main>
  )
}
