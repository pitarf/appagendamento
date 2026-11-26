import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { markPaymentPaid } from "@/lib/payments/confirm"

export async function POST(request: Request) {
  const token = request.headers.get("asaas-access-token")
  if (!process.env.ASAAS_WEBHOOK_TOKEN || token !== process.env.ASAAS_WEBHOOK_TOKEN) {
    return NextResponse.json({ error: "Token inválido." }, { status: 401 })
  }
  const body = (await request.json().catch(() => null)) as { event?: string; payment?: { id?: string } } | null
  const event = body?.event ?? ""
  if (event !== "PAYMENT_RECEIVED" && event !== "PAYMENT_CONFIRMED") {
    return NextResponse.json({ ok: true, ignored: true })
  }
  const providerChargeId = body?.payment?.id
  if (!providerChargeId) return NextResponse.json({ ok: true, missing: true })
  const payment = await prisma.payment.findFirst({ where: { providerChargeId } })
  if (!payment) return NextResponse.json({ ok: true, missing: true })
  await markPaymentPaid(prisma, payment.id, "webhook")
  return NextResponse.json({ ok: true })
}
