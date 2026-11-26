import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { isDemoMode } from "@/lib/demo"
import { COOKIE, cookieBase, signSession } from "@/lib/jwt"

export async function POST(request: Request) {
  if (!isDemoMode()) {
    return NextResponse.json({ error: "Modo demonstração desligado." }, { status: 404 })
  }
  const body = (await request.json().catch(() => null)) as { userId?: unknown } | null
  if (!body || typeof body.userId !== "string") {
    return NextResponse.json({ error: "Usuário inválido." }, { status: 400 })
  }
  const user = await prisma.user.findUnique({ where: { id: body.userId } })
  if (!user?.isDemo || (user.role !== "PROFESSIONAL" && user.role !== "CLIENT")) {
    return NextResponse.json({ error: "Usuário inválido." }, { status: 400 })
  }
  const token = await signSession({ uid: user.id, role: user.role, name: user.name })
  const response = NextResponse.json({
    ok: true,
    redirect: user.role === "CLIENT" ? "/minha-conta" : "/painel",
  })
  response.cookies.set(COOKIE, token, cookieBase())
  return response
}
