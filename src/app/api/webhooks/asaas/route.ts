import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { applyAsaasWebhook } from "@/lib/payments/events"

export async function POST(request: Request) {
  const token = request.headers.get("asaas-access-token")
  if (!process.env.ASAAS_WEBHOOK_TOKEN || token !== process.env.ASAAS_WEBHOOK_TOKEN) {
    return NextResponse.json({ error: "Token inválido." }, { status: 401 })
  }
  const body = (await request.json().catch(() => null)) as { event?: string; payment?: { id?: string; externalReference?: string } } | null
  const result = await applyAsaasWebhook(prisma, body ?? {})
  return NextResponse.json(result)
}
