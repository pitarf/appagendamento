import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { applyMercadoPagoNotification } from "@/lib/payments/events"
import { verifyMercadoPagoSignature } from "@/lib/payments/signature"

export async function POST(request: Request) {
  const url = new URL(request.url)
  const body = (await request.json().catch(() => null)) as { type?: string; topic?: string; data?: { id?: string | number } } | null
  const dataId = url.searchParams.get("data.id") || url.searchParams.get("id") || (body?.data?.id != null ? String(body.data.id) : null)
  const valid = verifyMercadoPagoSignature({
    secret: process.env.MP_WEBHOOK_SECRET ?? "",
    xSignature: request.headers.get("x-signature"),
    xRequestId: request.headers.get("x-request-id"),
    dataId,
  })
  if (!valid) return NextResponse.json({ error: "Assinatura inválida." }, { status: 401 })
  const result = await applyMercadoPagoNotification(prisma, { type: body?.type ?? body?.topic ?? "payment", dataId: dataId ?? "" })
  return NextResponse.json(result)
}
