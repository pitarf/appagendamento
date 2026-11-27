import type { PrismaClient } from "@prisma/client"
import { activatePlan } from "../billing"
import { scheduleForAppointment } from "../reminders"

export async function markPaymentPaid(db: PrismaClient, paymentId: string, source: "mock" | "webhook") {
  const payment = await db.payment.findUnique({
    where: { id: paymentId },
    include: { appointment: { include: { client: true, professional: { include: { user: true } } } } },
  })
  if (!payment) throw new Error("Cobrança não encontrada.")
  if (source === "mock" && payment.provider !== "mock") throw new Error("Esta cobrança não é de sandbox.")
  if (source === "webhook" && payment.provider !== "mercadopago") throw new Error("Esta cobrança não pertence ao Mercado Pago.")
  if (payment.status === "PAID") return payment

  await db.$transaction(async (tx) => {
    await tx.payment.update({ where: { id: payment.id }, data: { status: "PAID", paidAt: new Date() } })
    if (payment.appointment && payment.appointment.status === "PENDING_PAYMENT") {
      await tx.appointment.update({ where: { id: payment.appointment.id }, data: { status: "CONFIRMED" } })
    }
  })

  if (payment.kind === "PLATFORM_PLAN" && payment.planCode) {
    await activatePlan(db, {
      professionalId: payment.professionalId,
      plan: payment.planCode,
      interval: payment.billingInterval === "YEARLY" ? "YEARLY" : "MONTHLY",
      provider: payment.provider,
      providerSubscriptionId: payment.providerChargeId,
    })
  }

  if (payment.appointment && payment.appointment.status === "PENDING_PAYMENT") {
    await db.reminder.deleteMany({ where: { appointmentId: payment.appointment.id, status: "SCHEDULED", kind: "DUE" } })
    await scheduleForAppointment(db, {
      appointmentId: payment.appointment.id,
      status: "CONFIRMED",
      startsAt: payment.appointment.startsAt,
      clientName: payment.appointment.client.name,
      professionalName: payment.appointment.professional.user.name,
      email: payment.appointment.client.email,
      phone: payment.appointment.client.phone,
    })
  }
  return payment
}
