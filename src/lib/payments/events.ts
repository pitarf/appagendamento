import type { PrismaClient } from "@prisma/client"
import { activatePlan } from "../billing"
import { markPaymentPaid } from "./confirm"
import { fetchMercadoPagoOrder, fetchMercadoPagoPayment, fetchMercadoPagoPreapproval } from "./mercadopago"

export type RemoteCharge = { status: string; externalReference?: string }

type NoticeResult = { ok: true; duplicate?: boolean; ignored?: boolean; missing?: boolean }

export async function applyMercadoPagoNotification(
  db: PrismaClient,
  notice: { type?: string; dataId: string },
  deps?: {
    loadPayment?: (id: string) => Promise<RemoteCharge | null>
    loadOrder?: (id: string) => Promise<RemoteCharge | null>
    loadPreapproval?: (id: string) => Promise<RemoteCharge | null>
  },
): Promise<NoticeResult> {
  const type = (notice.type ?? "payment").toLowerCase()
  if (type === "order") {
    const remote = await (deps?.loadOrder ?? fetchMercadoPagoOrder)(notice.dataId)
    if (!remote) return { ok: true as const, missing: true }
    return applyPayment(db, notice.dataId, remote)
  }
  if (type.includes("preapproval") || type.includes("subscription")) {
    const remote = await (deps?.loadPreapproval ?? fetchMercadoPagoPreapproval)(notice.dataId)
    if (!remote) return { ok: true as const, missing: true }
    return applyPreapproval(db, notice.dataId, remote)
  }
  const remote = await (deps?.loadPayment ?? fetchMercadoPagoPayment)(notice.dataId)
  if (!remote) return { ok: true as const, missing: true }
  return applyPayment(db, notice.dataId, remote)
}

async function applyPayment(db: PrismaClient, dataId: string, remote: RemoteCharge): Promise<NoticeResult> {
  const reference = remote.externalReference ?? ""
  const payment = await db.payment.findFirst({
    where: { OR: [{ providerChargeId: dataId }, ...(reference ? [{ providerChargeId: reference }] : [])] },
  })
  if (remote.status === "approved") {
    if (!payment) {
      if (reference.startsWith("plan_")) {
        await activateFromReference(db, reference, dataId)
      }
      return { ok: true as const, missing: !reference.startsWith("plan_") }
    }
    if (payment.status === "PAID") return { ok: true as const, duplicate: true }
    await markPaymentPaid(db, payment.id, "webhook")
    return { ok: true as const }
  }
  if ((remote.status === "rejected" || remote.status === "cancelled") && reference.startsWith("plan_")) {
    const professionalId = reference.split("_")[1]
    if (professionalId) {
      await db.professional.updateMany({ where: { id: professionalId }, data: { billingStatus: "PAST_DUE", planStatus: "PAST_DUE" } })
    }
  }
  return { ok: true as const, ignored: true }
}

async function applyPreapproval(db: PrismaClient, dataId: string, remote: RemoteCharge): Promise<NoticeResult> {
  const reference = remote.externalReference ?? ""
  if (remote.status === "authorized") {
    const existing = await db.platformSubscription.findFirst({ where: { providerSubscriptionId: dataId, status: "ACTIVE" } })
    if (existing) return { ok: true as const, duplicate: true }
    if (reference.startsWith("plan_")) await activateFromReference(db, reference, dataId)
    return { ok: true as const }
  }
  if (remote.status === "paused" || remote.status === "cancelled") {
    const professionalId = reference.split("_")[1]
    if (professionalId) {
      await db.professional.updateMany({
        where: { id: professionalId },
        data: { billingStatus: remote.status === "cancelled" ? "CANCELED" : "PAST_DUE", planStatus: remote.status === "cancelled" ? "CANCELED" : "PAST_DUE" },
      })
    }
  }
  return { ok: true as const, ignored: true }
}

async function activateFromReference(db: PrismaClient, reference: string, providerSubscriptionId: string) {
  const [, professionalId, plan, interval] = reference.split("_")
  if (!professionalId || !plan) return
  await activatePlan(db, {
    professionalId,
    plan,
    interval: interval === "YEARLY" ? "YEARLY" : "MONTHLY",
    provider: "mercadopago",
    providerSubscriptionId,
  })
}
