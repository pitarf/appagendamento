"use server"

import { redirect } from "next/navigation"
import { annualTotal, planCatalog, trialDaysLeft } from "@/lib/billing"
import { prisma } from "@/lib/db"
import { getPaymentProvider } from "@/lib/payments"
import { buildMockPixPayload } from "@/lib/payments/mock"
import { requireProfessional } from "@/lib/session"

export async function startCheckout(formData: FormData) {
  const { professional, session } = await requireProfessional()
  const plan = String(formData.get("plan") ?? "")
  const interval = formData.get("interval") === "YEARLY" ? "YEARLY" : "MONTHLY"
  const billingType = formData.get("method") === "CREDIT_CARD" ? "CREDIT_CARD" : "PIX"
  const catalog = await planCatalog(prisma)
  const chosen = catalog.find((item) => item.id === plan)
  if (!chosen) redirect("/faturamento?erro=Plano%20inv%C3%A1lido")
  const count = await prisma.client.count({ where: { professionalId: professional.id, archived: false } })
  if (count > chosen.maxClients) {
    redirect(`/faturamento?erro=${encodeURIComponent(`Você tem ${count} clientes. O plano ${chosen.name} cabe ${chosen.maxClients}.`)}`)
  }
  const amountCents = interval === "YEARLY" ? annualTotal(chosen.monthlyPriceCents, chosen.annualDiscountPercent) : chosen.monthlyPriceCents
  const user = await prisma.user.findUniqueOrThrow({ where: { id: session.uid } })
  const charge = await getPaymentProvider().startPlatformPlan({
    plan: chosen.id,
    amountCents,
    professionalId: professional.id,
    payerName: user.name,
    payerEmail: user.email,
    billingType,
    cycle: interval,
    trialDays: chosen.id === "MEDIO" && professional.billingStatus === "TRIALING" ? trialDaysLeft(professional.trialEndsAt) : 0,
  })
  const payment = await prisma.payment.create({
    data: {
      professionalId: professional.id,
      kind: "PLATFORM_PLAN",
      amountCents,
      feeCents: 0,
      netCents: amountCents,
      status: "PENDING",
      provider: charge.provider,
      providerChargeId: charge.providerSubscriptionId,
      pixCopyPaste: charge.pixCopyPaste ?? (charge.provider === "mock" && billingType === "PIX" ? buildMockPixPayload({ txId: charge.providerSubscriptionId, amountCents }) : null),
      checkoutUrl: charge.checkoutUrl,
      planCode: chosen.id,
      billingInterval: interval,
    },
  })
  if (charge.checkoutUrl && charge.provider === "mercadopago") redirect(charge.checkoutUrl)
  redirect(`/pagamento/${payment.id}?plano=1`)
}

export async function cancelSubscription() {
  const { professional } = await requireProfessional()
  const periodEndsAt = professional.periodEndsAt ?? professional.trialEndsAt ?? new Date()
  await prisma.professional.update({
    where: { id: professional.id },
    data: { billingStatus: "CANCELED", planStatus: "CANCELED" },
  })
  await prisma.platformSubscription.updateMany({
    where: { professionalId: professional.id, status: { in: ["ACTIVE", "TRIALING"] } },
    data: { status: "CANCELED", cancelAtPeriodEnd: true, currentPeriodEnd: periodEndsAt },
  })
  redirect("/faturamento?cancelado=1")
}
