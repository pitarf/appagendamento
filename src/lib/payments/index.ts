import { asaasProvider } from "./asaas"
import { mockProvider } from "./mock"
import { providerName, type PaymentProvider } from "./types"

export function getPaymentProvider(): PaymentProvider {
  return providerName() === "asaas" ? asaasProvider : mockProvider
}

export function integrationStatus() {
  const payments = providerName()
  const paymentMissing =
    payments === "asaas"
      ? ["ASAAS_API_KEY", "ASAAS_WEBHOOK_TOKEN"].filter((key) => !process.env[key])
      : []
  return {
    payments: payments === "asaas" ? "Asaas" : "Sandbox",
    paymentReady: paymentMissing.length === 0,
    paymentMissing,
    notifier: process.env.NOTIFIER_PROVIDER === "stub" || !process.env.NOTIFIER_PROVIDER ? "Stub" : process.env.NOTIFIER_PROVIDER,
    demo: process.env.DEMO_MODE === "true",
  }
}

export { buildMockPixPayload } from "./mock"
export type { PaymentProvider, PixChargeInput, RecurringInput } from "./types"
