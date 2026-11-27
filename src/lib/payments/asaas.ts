import type { Payer, PaymentProvider, PixChargeInput, PlanChargeInput, RecurringInput, Split } from "./types"

type AsaasError = { errors?: { description?: string }[] }

function reais(cents: number) {
  return Number((cents / 100).toFixed(2))
}

function apiUrl() {
  return (process.env.ASAAS_API_URL ?? "https://api-sandbox.asaas.com/v3").replace(/\/$/, "")
}

async function asaas<T>(path: string, init?: RequestInit): Promise<T> {
  const key = process.env.ASAAS_API_KEY
  if (!key) {
    throw new Error(
      "ASAAS_API_KEY não configurada. Defina PAYMENT_PROVIDER=asaas, ASAAS_API_KEY, ASAAS_API_URL e ASAAS_WEBHOOK_TOKEN.",
    )
  }
  const response = await fetch(`${apiUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      access_token: key,
      ...(init?.headers ?? {}),
    },
  })
  const data = (await response.json().catch(() => ({}))) as T & AsaasError
  if (!response.ok) {
    throw new Error(data.errors?.[0]?.description || `Asaas respondeu ${response.status}`)
  }
  return data
}

async function customerId(payer: Payer) {
  const email = payer.email?.trim().toLowerCase()
  if (email) {
    const found = await asaas<{ data?: { id: string }[] }>(`/customers?email=${encodeURIComponent(email)}&limit=1`)
    if (found.data?.[0]?.id) return found.data[0].id
  }
  const created = await asaas<{ id: string }>("/customers", {
    method: "POST",
    body: JSON.stringify({
      name: payer.name,
      email: email || undefined,
      mobilePhone: payer.phone || undefined,
      notificationDisabled: true,
    }),
  })
  return created.id
}

function splitPayload(split: Split) {
  if (!split.walletId) return undefined
  return [{ walletId: split.walletId, fixedValue: reais(split.netCents) }]
}

export const asaasProvider: PaymentProvider = {
  name: "asaas",
  async createPixCharge(input: PixChargeInput) {
    const customer = await customerId(input.payer)
    const payment = await asaas<{ id: string }>("/payments", {
      method: "POST",
      body: JSON.stringify({
        customer,
        billingType: "PIX",
        value: reais(input.amountCents),
        dueDate: input.dueDate,
        description: input.description,
        externalReference: input.externalReference,
        split: splitPayload(input.split),
      }),
    })
    const qr = await asaas<{ payload?: string }>(`/payments/${payment.id}/pixQrCode`)
    if (!qr.payload) throw new Error("Asaas não devolveu o código Pix.")
    return { provider: "asaas", providerChargeId: payment.id, pixCopyPaste: qr.payload, status: "PENDING" }
  },
  async createRecurringPix(input: RecurringInput) {
    const customer = await customerId(input.payer)
    const subscription = await asaas<{ id: string }>("/subscriptions", {
      method: "POST",
      body: JSON.stringify({
        customer,
        billingType: "PIX",
        value: reais(input.amountCents),
        nextDueDate: input.nextDueDate,
        cycle: "MONTHLY",
        description: input.description,
        externalReference: input.externalReference,
        split: splitPayload(input.split),
      }),
    })
    return { provider: "asaas", providerSubscriptionId: subscription.id, status: "ACTIVE" }
  },
  async startPlatformPlan(input: PlanChargeInput) {
    const customer = await customerId({ name: input.payerName, email: input.payerEmail })
    const today = new Date().toISOString().slice(0, 10)
    const billingType = input.billingType ?? "PIX"
    const subscription = await asaas<{ id: string }>("/subscriptions", {
      method: "POST",
      body: JSON.stringify({
        customer,
        billingType,
        value: reais(input.amountCents),
        nextDueDate: today,
        cycle: input.cycle ?? "MONTHLY",
        description: `Plano Liora ${input.plan}`,
        externalReference: `plan_${input.professionalId}_${input.plan}`,
      }),
    })
    const payments = await asaas<{ data?: { id: string; invoiceUrl?: string }[] }>(`/subscriptions/${subscription.id}/payments`)
    const first = payments.data?.[0]
    let pixCopyPaste: string | undefined
    if (first && billingType === "PIX") {
      const qr = await asaas<{ payload?: string }>(`/payments/${first.id}/pixQrCode`)
      pixCopyPaste = qr.payload
    }
    return {
      provider: "asaas" as const,
      providerSubscriptionId: subscription.id,
      status: "PENDING" as const,
      checkoutUrl: first?.invoiceUrl,
      pixCopyPaste,
    }
  },
}
