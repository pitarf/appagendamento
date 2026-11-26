"use server"

import { redirect } from "next/navigation"
import { actionError, type ActionState } from "@/lib/action-state"
import { attachBookingReminders, bookSlot, cancelAppointment, rescheduleAppointment } from "@/lib/booking"
import { prisma } from "@/lib/db"
import { markPaymentPaid } from "@/lib/payments/confirm"
import { getSession } from "@/lib/session"

export async function bookPublic(_state: ActionState, formData: FormData): Promise<ActionState> {
  const professionalId = String(formData.get("professionalId") ?? "")
  const startsAt = new Date(String(formData.get("startsAt") ?? ""))
  const name = String(formData.get("name") ?? "").trim()
  const email = String(formData.get("email") ?? "").trim().toLowerCase()
  const phone = String(formData.get("phone") ?? "").trim()
  if (Number.isNaN(startsAt.getTime())) return { error: "Escolha um horário." }
  if (name.length < 3) return { error: "Informe seu nome." }
  if (!email.includes("@")) return { error: "Informe um e-mail para o lembrete e o link da sessão." }
  if (phone.replace(/\D/g, "").length < 10) return { error: "Informe um telefone com DDD." }

  const session = await getSession()
  let paymentId = ""
  try {
    const booking = await bookSlot(prisma, {
      professionalId,
      startsAt,
      client: { name, email, phone, userId: session?.role === "CLIENT" ? session.uid : null },
    })
    if (session?.role === "CLIENT" && booking.client.email === email && !booking.client.userId) {
      await prisma.client.update({ where: { id: booking.client.id }, data: { userId: session.uid } })
    }
    await attachBookingReminders(prisma, booking)
    paymentId = booking.payment.id
  } catch (error) {
    return actionError(error)
  }
  redirect(`/pagamento/${paymentId}`)
}

export async function cancelByToken(formData: FormData) {
  const manageToken = String(formData.get("manageToken") ?? "")
  let message = ""
  try {
    await cancelAppointment(prisma, { manageToken })
  } catch (error) {
    message = actionError(error).error ?? "Não foi possível cancelar."
  }
  if (message) redirect(`/consulta/${manageToken}?erro=${encodeURIComponent(message)}`)
  redirect(`/consulta/${manageToken}?cancelada=1`)
}

export async function rescheduleByToken(_state: ActionState, formData: FormData): Promise<ActionState> {
  const manageToken = String(formData.get("manageToken") ?? "")
  const startsAt = new Date(String(formData.get("startsAt") ?? ""))
  if (Number.isNaN(startsAt.getTime())) return { error: "Escolha o novo horário." }
  try {
    await rescheduleAppointment(prisma, { manageToken, startsAt })
  } catch (error) {
    return actionError(error)
  }
  redirect(`/consulta/${manageToken}?reagendada=1`)
}

export async function confirmMockPayment(_state: ActionState, formData: FormData): Promise<ActionState> {
  const paymentId = String(formData.get("paymentId") ?? "")
  try {
    await markPaymentPaid(prisma, paymentId, "mock")
  } catch (error) {
    return actionError(error)
  }
  redirect(`/pagamento/${paymentId}`)
}
