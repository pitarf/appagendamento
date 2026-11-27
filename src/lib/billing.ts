import type { PrismaClient } from "@prisma/client"
import { PLANS, type PlanId, isPlanId } from "./plans"

export type AccessLevel = "full" | "blocked"

export function accessOf(input: { billingStatus: string; trialEndsAt: Date | null; periodEndsAt: Date | null }, now = new Date()): AccessLevel {
  if (input.billingStatus === "TRIALING" && input.trialEndsAt && input.trialEndsAt > now) return "full"
  if ((input.billingStatus === "ACTIVE" || input.billingStatus === "CANCELED") && input.periodEndsAt && input.periodEndsAt > now) return "full"
  if (input.billingStatus === "ACTIVE" && !input.periodEndsAt) return "full"
  return "blocked"
}

export function trialDaysLeft(trialEndsAt: Date | null, now = new Date()) {
  if (!trialEndsAt || trialEndsAt <= now) return 0
  return Math.ceil((trialEndsAt.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
}

export function annualTotal(monthlyCents: number, discountPercent: number) {
  const year = monthlyCents * 12
  return year - Math.round((year * discountPercent) / 100)
}

export async function planCatalog(db: PrismaClient) {
  const rows = await db.planSetting.findMany({ orderBy: { monthlyPriceCents: "asc" } })
  if (rows.length > 0) return rows
  return Object.values(PLANS).map((plan) => ({
    id: plan.id,
    name: plan.name,
    monthlyPriceCents: plan.priceCents,
    annualDiscountPercent: 20,
    maxClients: plan.maxClients,
    description: plan.description,
  }))
}

export function catalogPlan(rows: Awaited<ReturnType<typeof planCatalog>>, id: string) {
  return rows.find((plan) => plan.id === id) ?? rows[0]
}

export function isKnownPlan(id: string): id is PlanId {
  return isPlanId(id)
}

export async function activatePlan(
  db: PrismaClient,
  input: { professionalId: string; plan: string; interval: string; provider: string; providerSubscriptionId?: string | null },
) {
  const now = new Date()
  const periodEndsAt = new Date(now.getTime() + (input.interval === "YEARLY" ? 365 : 30) * 24 * 60 * 60 * 1000)
  await db.$transaction([
    db.professional.update({
      where: { id: input.professionalId },
      data: { plan: input.plan, planStatus: "ACTIVE", billingStatus: "ACTIVE", periodEndsAt, trialEndsAt: null },
    }),
    db.platformSubscription.create({
      data: {
        professionalId: input.professionalId,
        plan: input.plan,
        interval: input.interval,
        status: "ACTIVE",
        provider: input.provider,
        providerSubscriptionId: input.providerSubscriptionId,
        currentPeriodEnd: periodEndsAt,
      },
    }),
  ])
  return periodEndsAt
}
