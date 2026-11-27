import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { exchangeMercadoPagoCode, readOAuthState, saveMercadoPagoConnection } from "@/lib/payments/account"

function origin(request: Request) {
  return (process.env.NEXT_PUBLIC_APP_URL ?? new URL(request.url).origin).replace(/\/$/, "")
}

export async function GET(request: Request) {
  const url = new URL(request.url)
  const back = new URL("/configuracoes", origin(request))
  const professionalId = readOAuthState(url.searchParams.get("state") ?? "")
  const code = url.searchParams.get("code")
  if (!professionalId || !code) {
    back.searchParams.set("mp", "erro")
    return NextResponse.redirect(back)
  }
  try {
    const connection = await exchangeMercadoPagoCode(code)
    await saveMercadoPagoConnection(prisma, professionalId, connection)
    back.searchParams.set("mp", "conectado")
  } catch {
    back.searchParams.set("mp", "erro")
  }
  return NextResponse.redirect(back)
}
