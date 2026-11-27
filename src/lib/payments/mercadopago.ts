import { randomUUID } from "node:crypto"
import { marketplaceFeeReais } from "../money"
import type { PaymentProvider, PixChargeInput, PlanChargeInput, RecurringInput } from "./types"

const API = "https://api.mercadopago.com"

type Order = { id?: string; checkout_url?: string; status?: string; status_detail?: string; external_reference?: string }
type Preapproval = { id?: string; init_point?: string }
type MpError = { message?: string; error?: string; cause?: { description?: string }[] }

function reais(cents: number) {
  return Number((cents / 100).toFixed(2))
}

function appUrl() {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://127.0.0.1:43123").replace(/\/$/, "")
}

async function mp<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init?.headers ?? {}),
    },
  })
  const data = (await response.json().catch(() => ({}))) as T & MpError
  if (!response.ok) {
    throw new Error(data.cause?.[0]?.description || data.message || data.error || `Mercado Pago respondeu ${response.status}.`)
  }
  return data
}

function money(cents: number) {
  return reais(cents).toFixed(2)
}

export const mercadoPagoProvider: PaymentProvider = {
  name: "mercadopago",
  async createPixCharge(input: PixChargeInput) {
    const token = input.collectorAccessToken
    if (!token) throw new Error("Conecte o Mercado Pago em Configurações para receber de clientes.")
    const amount = money(input.amountCents)
    const email = input.payer.email?.trim().toLowerCase()
    const order = await mp<Order>("/v1/orders", token, {
      method: "POST",
      headers: { "X-Idempotency-Key": randomUUID() },
      body: JSON.stringify({
        type: "online",
        processing_mode: "manual",
        total_amount: amount,
        description: input.description,
        external_reference: input.externalReference,
        marketplace_fee: marketplaceFeeReais(input.amountCents).toFixed(2),
        ...(email ? { payer: { email, name: input.payer.name } } : {}),
        items: [{ title: input.description, unit_price: amount, quantity: 1 }],
        config: {
          online: {
            success_url: `${appUrl()}/pagamento/retorno`,
            failure_url: `${appUrl()}/pagamento/retorno`,
            pending_url: `${appUrl()}/pagamento/retorno`,
            auto_return: "approved",
          },
        },
      }),
    })
    if (!order.id || !order.checkout_url) throw new Error("Mercado Pago não devolveu o checkout.")
    return {
      provider: "mercadopago",
      providerChargeId: input.externalReference,
      pixCopyPaste: "",
      checkoutUrl: order.checkout_url,
      status: "PENDING",
    }
  },
  async createRecurringPix(input: RecurringInput) {
    const token = input.collectorAccessToken
    if (!token) throw new Error("Conecte o Mercado Pago em Configurações para receber de clientes.")
    const email = input.payer.email?.trim().toLowerCase()
    if (!email) throw new Error("O cliente precisa de e-mail para a mensalidade no Mercado Pago.")
    const preapproval = await mp<Preapproval>("/preapproval", token, {
      method: "POST",
      body: JSON.stringify({
        reason: input.description,
        external_reference: input.externalReference,
        payer_email: email,
        auto_recurring: {
          frequency: 1,
          frequency_type: "months",
          transaction_amount: reais(input.amountCents),
          currency_id: "BRL",
        },
        application_fee: marketplaceFeeReais(input.amountCents),
        back_url: appUrl(),
        status: "pending",
        notification_url: `${appUrl()}/api/webhooks/mercadopago`,
      }),
    })
    if (!preapproval.id) throw new Error("Mercado Pago não criou a mensalidade.")
    return {
      provider: "mercadopago",
      providerSubscriptionId: input.externalReference,
      status: "PENDING",
      checkoutUrl: preapproval.init_point,
    }
  },
  async startPlatformPlan(input: PlanChargeInput) {
    const token = process.env.MP_ACCESS_TOKEN
    if (!token) throw new Error("Defina MP_ACCESS_TOKEN da conta da Liora para cobrar a assinatura.")
    const cycle = input.cycle === "YEARLY" ? "YEARLY" : "MONTHLY"
    const trialDays = input.trialDays ?? (input.plan === "MEDIO" ? 14 : 0)
    const preapproval = await mp<Preapproval>("/preapproval", token, {
      method: "POST",
      body: JSON.stringify({
        reason: `Liora ${input.plan}`,
        external_reference: `plan_${input.professionalId}_${input.plan}_${cycle}`,
        payer_email: input.payerEmail,
        auto_recurring: {
          frequency: cycle === "YEARLY" ? 12 : 1,
          frequency_type: "months",
          transaction_amount: reais(input.amountCents),
          currency_id: "BRL",
          ...(trialDays > 0 ? { free_trial: { frequency: trialDays, frequency_type: "days" } } : {}),
        },
        back_url: `${appUrl()}/faturamento?evento=assinatura`,
        status: "pending",
        notification_url: `${appUrl()}/api/webhooks/mercadopago`,
      }),
    })
    if (!preapproval.id) throw new Error("Mercado Pago não criou a assinatura da Liora.")
    return {
      provider: "mercadopago",
      providerSubscriptionId: `plan_${input.professionalId}_${input.plan}_${cycle}`,
      status: "PENDING",
      checkoutUrl: preapproval.init_point,
    }
  },
}

export async function fetchMercadoPagoOrder(id: string) {
  const token = process.env.MP_ACCESS_TOKEN
  if (!token) return null
  const data = await mp<Order>(`/v1/orders/${id}`, token)
  const approved = data.status === "processed" || data.status_detail === "accredited"
  return { status: approved ? "approved" : (data.status ?? ""), externalReference: data.external_reference }
}

export async function fetchMercadoPagoPayment(id: string) {
  const token = process.env.MP_ACCESS_TOKEN
  if (!token) return null
  const data = await mp<{ status?: string; external_reference?: string }>(`/v1/payments/${id}`, token)
  return { status: data.status ?? "", externalReference: data.external_reference }
}

export async function fetchMercadoPagoPreapproval(id: string) {
  const token = process.env.MP_ACCESS_TOKEN
  if (!token) return null
  const data = await mp<{ status?: string; external_reference?: string }>(`/preapproval/${id}`, token)
  return { status: data.status ?? "", externalReference: data.external_reference }
}
