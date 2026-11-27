import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { saveMockConnection, signOAuthState, usesMercadoPago } from "@/lib/payments/account"
import { requireProfessional } from "@/lib/session"

function origin(request: Request) {
  return (process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin).replace(/\/$/, "")
}

export async function GET(request: Request) {
  const { professional } = await requireProfessional()
  const back = new URL("/configuracoes", origin(request))
  if (!usesMercadoPago() || !process.env.MP_CLIENT_ID || !process.env.MP_CLIENT_SECRET) {
    await saveMockConnection(prisma, professional.id)
    back.searchParams.set("mp", "conectado")
    return NextResponse.redirect(back)
  }
  const redirectUri = process.env.MP_OAUTH_REDIRECT_URI
  if (!redirectUri) {
    back.searchParams.set("mp", "erro")
    return NextResponse.redirect(back)
  }
  const url = new URL("https://auth.mercadopago.com.br/authorization")
  url.searchParams.set("client_id", process.env.MP_CLIENT_ID)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("platform_id", "mp")
  url.searchParams.set("redirect_uri", redirectUri)
  url.searchParams.set("state", signOAuthState(professional.id))
  return NextResponse.redirect(url)
}
