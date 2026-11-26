"use client"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

export function CancelDialog({ action, token, appointmentId, label = "Cancelar" }: { action: (data: FormData) => Promise<void>; token?: string; appointmentId?: string; label?: string }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="ghost" size="sm">
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogTitle>Cancelar esta sessão?</DialogTitle>
        <DialogDescription>O horário volta a ficar livre para qualquer pessoa. Um Pix ainda pendente é cancelado junto.</DialogDescription>
        <form action={action} className="mt-5 flex justify-end gap-2">
          {token ? <input type="hidden" name="manageToken" value={token} /> : null}
          {appointmentId ? <input type="hidden" name="appointmentId" value={appointmentId} /> : null}
          <Button type="submit" variant="destructive">
            Confirmar cancelamento
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  )
}
