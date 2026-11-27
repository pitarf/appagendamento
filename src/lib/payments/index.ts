import { mockProvider } from "./mock"
import { mercadoPagoProvider } from "./mercadopago"
import { providerName, type PaymentProvider } from "./types"

export function getPaymentProvider(): PaymentProvider {
  return providerName() === "mercadopago" ? mercadoPagoProvider : mockProvider
}

export function integrationStatus() {
  const payments = providerName()
  const paymentMissing =
    payments === "mercadopago"
      ? ["MP_ACCESS_TOKEN", "MP_PUBLIC_KEY", "MP_CLIENT_ID", "MP_CLIENT_SECRET", "MP_WEBHOOK_SECRET", "MP_OAUTH_REDIRECT_URI"].filter((key) => !process.env[key])
      : []
  return {
    payments: payments === "mercadopago" ? "Mercado Pago" : "Sandbox",
    paymentReady: paymentMissing.length === 0,
    paymentMissing,
    notifier: process.env.NOTIFIER_PROVIDER === "stub" || !process.env.NOTIFIER_PROVIDER ? "Stub" : process.env.NOTIFIER_PROVIDER,
    demo: process.env.DEMO_MODE === "true",
  }
}

export { buildMockPixPayload } from "./mock"
export type { PaymentProvider, PixChargeInput, RecurringInput } from "./types"
