import type { PrismaClient } from "@prisma/client"
import { activatePlan } from "../billing"
import { markPaymentPaid } from "./confirm"

type AsaasBody = {
  event?: string
  payment?: { id?: string; externalReference?: string }
}

export async function applyAsaasWebhook(db: PrismaClient, body: AsaasBody) {
  const event = body.event ?? ""
  const providerChargeId = body.payment?.id
  const external = body.payment?.externalReference ?? ""

  if (event === "PAYMENT_OVERDUE" && external.startsWith("plan_")) {
    const professionalId = external.split("_")[1]
    if (professionalId) {
      await db.professional.updateMany({ where: { id: professionalId }, data: { billingStatus: "PAST_DUE", planStatus: "PAST_DUE" } })
    }
    return { ok: true as const }
  }

  if (event !== "PAYMENT_RECEIVED" && event !== "PAYMENT_CONFIRMED") return { ok: true as const, ignored: true }
  if (!providerChargeId && !external) return { ok: true as const, missing: true }

  const payment = providerChargeId ? await db.payment.findFirst({ where: { providerChargeId } }) : null
  if (payment) {
    await markPaymentPaid(db, payment.id, "webhook")
    return { ok: true as const }
  }

  if (external.startsWith("plan_")) {
    const [, professionalId, plan] = external.split("_")
    if (professionalId && plan) {
      await activatePlan(db, { professionalId, plan, interval: "MONTHLY", provider: "asaas", providerSubscriptionId: providerChargeId })
    }
  }
  return { ok: true as const }
}
