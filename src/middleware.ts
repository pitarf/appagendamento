import { NextResponse, type NextRequest } from "next/server"
import { readSession } from "./lib/jwt"

const professionalPrefixes = ["/painel", "/agenda", "/clientes", "/disponibilidade", "/planos", "/configuracoes", "/faturamento", "/comecar", "/conta"]
const clientPrefixes = ["/minha-conta"]

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const needsProfessional = matches(pathname, professionalPrefixes)
  const needsClient = matches(pathname, clientPrefixes)
  const needsAdmin = pathname === "/admin" || pathname.startsWith("/admin/")
  if (!needsProfessional && !needsClient && !needsAdmin) return NextResponse.next()

  const session = await readSession(request.cookies.get("liora_session")?.value)
  if (!session) {
    const url = request.nextUrl.clone()
    url.pathname = "/entrar"
    url.searchParams.set("next", pathname)
    return NextResponse.redirect(url)
  }
  if (needsAdmin && session.role !== "SUPERADMIN") {
    return NextResponse.redirect(new URL("/painel", request.url))
  }
  if (session.role === "SUPERADMIN" && needsProfessional) {
    return NextResponse.redirect(new URL("/admin", request.url))
  }
  if (needsProfessional && session.role !== "PROFESSIONAL") {
    return NextResponse.redirect(new URL(session.role === "CLIENT" ? "/minha-conta" : "/admin", request.url))
  }
  if (needsClient && session.role !== "CLIENT") {
    return NextResponse.redirect(new URL("/painel", request.url))
  }
  return NextResponse.next()
}

export const config = {
  matcher: [
    "/painel",
    "/painel/:path*",
    "/agenda",
    "/agenda/:path*",
    "/clientes",
    "/clientes/:path*",
    "/disponibilidade",
    "/disponibilidade/:path*",
    "/planos",
    "/planos/:path*",
    "/configuracoes",
    "/configuracoes/:path*",
    "/faturamento",
    "/faturamento/:path*",
    "/comecar",
    "/conta/:path*",
    "/admin",
    "/admin/:path*",
    "/minha-conta",
    "/minha-conta/:path*",
  ],
}
