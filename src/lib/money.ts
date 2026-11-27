export function platformFeePercent() {
  const value = Number(process.env.PLATFORM_FEE_PERCENT ?? "3")
  if (!Number.isFinite(value) || value < 0 || value > 100) return 3
  return value
}

export function splitAmount(amountCents: number, feePercent = platformFeePercent()) {
  const feeCents = Math.round((amountCents * feePercent) / 100)
  return {
    feePercent,
    feeCents,
    netCents: amountCents - feeCents,
  }
}

export function marketplaceFeeReais(amountCents: number, feePercent = platformFeePercent()) {
  return Number((splitAmount(amountCents, feePercent).feeCents / 100).toFixed(2))
}

export function parseReais(input: string) {
  let value = input.trim().replace(/R\$\s?/i, "").replace(/\s/g, "")
  if (!value) return null
  if (value.includes(",")) value = value.replace(/\./g, "").replace(",", ".")
  const amount = Number(value)
  if (!Number.isFinite(amount) || amount < 0 || amount > 100_000) return null
  return Math.round(amount * 100)
}

export function reaisInput(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

export function formatBRL(cents: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100)
}

type BalancePayment = { status: string; kind: string; amountCents: number }
type BalancePackage = { status: string; monthlyCents: number; nextDueAt: Date | null }

export function openBalanceCents(input: {
  payments: BalancePayment[]
  packages?: BalancePackage[]
  now?: Date
}) {
  const now = input.now ?? new Date()
  const pending = input.payments
    .filter((payment) => payment.status === "PENDING" && (payment.kind === "SESSION" || payment.kind === "PACKAGE"))
    .reduce((sum, payment) => sum + payment.amountCents, 0)
  const hasPendingPackage = input.payments.some((payment) => payment.status === "PENDING" && payment.kind === "PACKAGE")
  const overdue = hasPendingPackage
    ? 0
    : (input.packages ?? [])
        .filter((item) => item.status === "ACTIVE" && item.nextDueAt && item.nextDueAt < now)
        .reduce((sum, item) => sum + item.monthlyCents, 0)
  return pending + overdue
}
