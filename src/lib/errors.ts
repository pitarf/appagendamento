export class SlotTakenError extends Error {
  readonly code = "SLOT_TAKEN"
  constructor() {
    super("SLOT_TAKEN")
    this.name = "SlotTakenError"
  }
}

export class SlotUnavailableError extends Error {
  readonly code = "SLOT_UNAVAILABLE"
  constructor() {
    super("SLOT_UNAVAILABLE")
    this.name = "SlotUnavailableError"
  }
}

export class PayoutNotConnectedError extends Error {
  readonly code = "PAYOUT_NOT_CONNECTED"
  constructor() {
    super("Conecte o Mercado Pago em Configurações para receber de clientes.")
    this.name = "PayoutNotConnectedError"
  }
}

export class BillingBlockedError extends Error {
  readonly code = "BILLING_BLOCKED"
  constructor() {
    super("A assinatura não está ativa.")
    this.name = "BillingBlockedError"
  }
}

export class PlanLimitError extends Error {
  readonly code = "PLAN_LIMIT"
  constructor(
    public limit: number,
    public current: number,
  ) {
    super("PLAN_LIMIT")
    this.name = "PlanLimitError"
  }
}
