import { randomUUID } from "node:crypto"
import type { PaymentProvider, PixChargeInput, PlanChargeInput, RecurringInput } from "./types"

export function buildMockPixPayload(input: { txId: string; amountCents: number }) {
  const amount = (input.amountCents / 100).toFixed(2)
  const id = input.txId.replace(/-/g, "").slice(0, 32).padEnd(32, "0")
  return [
    "00020126",
    "580014BR.GOV.BCB.PIX",
    `01${String(id.length).padStart(2, "0")}${id}`,
    "52040000",
    "5303986",
    `54${String(amount.length).padStart(2, "0")}${amount}`,
    "5802BR",
    "5920LIORA PAGAMENTOS",
    "6009SAO PAULO",
    "62070503***",
    "6304MOCK",
  ].join("")
}

export const mockProvider: PaymentProvider = {
  name: "mock",
  async createPixCharge(input: PixChargeInput) {
    const providerChargeId = `mock_${randomUUID()}`
    return {
      provider: "mock",
      providerChargeId,
      pixCopyPaste: buildMockPixPayload({ txId: providerChargeId, amountCents: input.amountCents }),
      status: "PENDING",
    }
  },
  async createRecurringPix(input: RecurringInput) {
    return {
      provider: "mock",
      providerSubscriptionId: `mock_sub_${input.externalReference}_${randomUUID()}`,
      status: "ACTIVE",
    }
  },
  async startPlatformPlan(input: PlanChargeInput) {
    const providerSubscriptionId = `mock_plan_${input.plan}_${randomUUID()}`
    return {
      provider: "mock",
      providerSubscriptionId,
      status: "PENDING" as const,
      pixCopyPaste: input.billingType === "CREDIT_CARD" ? undefined : buildMockPixPayload({ txId: providerSubscriptionId, amountCents: input.amountCents }),
    }
  },
}
