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
  if (formData.get("consent") !== "on") return { error: "É preciso aceitar os termos e a política de privacidade para reservar." }
  const { consumeLimit, clientIp } = await import("@/lib/ratelimit")
  const limit = await consumeLimit(`book:${await clientIp()}`, 20, 60 * 60 * 1000)
  if (!limit.ok) return { error: "Muitas reservas a partir desta rede. Tente de novo em alguns minutos." }

  const session = await getSession()
  let paymentId = ""
  try {
    const booking = await bookSlot(prisma, {
      professionalId,
      startsAt,
      client: { name, email, phone, userId: session?.role === "CLIENT" ? session.uid : null },
      serviceId: String(formData.get("serviceId") ?? "") || undefined,
      enforceNotice: true,
      consentAt: new Date(),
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
  const current = await prisma.appointment.findUnique({ where: { manageToken }, include: { professional: true } })
  if (current && current.status !== "CANCELLED" && current.status !== "COMPLETED") {
    const limit = current.startsAt.getTime() - current.professional.cancelHours * 60 * 60 * 1000
    if (Date.now() > limit) {
      redirect(`/consulta/${manageToken}?erro=${encodeURIComponent(`O cancelamento pelo link vale até ${current.professional.cancelHours} horas antes. Fale com o profissional.`)}`)
    }
  }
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
