export type Payer = { name: string; email?: string | null; phone?: string | null }

export type Split = {
  walletId?: string | null
  feeCents: number
  netCents: number
}

export type PixChargeInput = {
  amountCents: number
  description: string
  externalReference: string
  dueDate: string
  payer: Payer
  split: Split
  collectorAccessToken?: string | null
}

export type PixChargeResult = {
  provider: "mock" | "mercadopago"
  providerChargeId: string
  pixCopyPaste: string
  checkoutUrl?: string
  status: "PENDING"
}

export type RecurringInput = {
  amountCents: number
  description: string
  externalReference: string
  nextDueDate: string
  payer: Payer
  split: Split
  collectorAccessToken?: string | null
}

export type RecurringResult = {
  provider: "mock" | "mercadopago"
  providerSubscriptionId: string
  status: "ACTIVE" | "PENDING"
  checkoutUrl?: string
  pixCopyPaste?: string
}

export type PlanChargeInput = {
  plan: string
  amountCents: number
  professionalId: string
  payerName: string
  payerEmail: string
  billingType?: "PIX" | "CREDIT_CARD"
  cycle?: "MONTHLY" | "YEARLY"
  trialDays?: number
}

export interface PaymentProvider {
  readonly name: "mock" | "mercadopago"
  createPixCharge(input: PixChargeInput): Promise<PixChargeResult>
  createRecurringPix(input: RecurringInput): Promise<RecurringResult>
  startPlatformPlan(input: PlanChargeInput): Promise<RecurringResult>
}

export function providerName(): "mock" | "mercadopago" {
  return process.env.PAYMENT_PROVIDER === "mercadopago" ? "mercadopago" : "mock"
}
