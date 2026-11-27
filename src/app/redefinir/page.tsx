"use client"

import { useActionState } from "react"
import { useSearchParams } from "next/navigation"
import { Suspense } from "react"
import { Alert } from "@/components/blocks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import type { ActionState } from "@/lib/action-state"
import { resetPassword } from "@/server/auth-actions"

function Form() {
  const token = useSearchParams().get("token") ?? ""
  const [state, action, pending] = useActionState(resetPassword, {} as ActionState)
  return (
    <form action={action} className="mt-6 space-y-3">
      <input type="hidden" name="token" value={token} />
      <Input name="password" type="password" minLength={8} required placeholder="Nova senha" />
      {state.error ? <Alert>{state.error}</Alert> : null}
      <Button disabled={pending}>{pending ? "Salvando…" : "Salvar senha"}</Button>
    </form>
  )
}

export default function ResetPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-16">
      <h1 className="text-4xl">Nova senha</h1>
      <Suspense>
        <Form />
      </Suspense>
    </main>
  )
}
