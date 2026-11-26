import { NextResponse, type NextRequest } from "next/server"
import { readSession } from "./lib/jwt"

const professionalPrefixes = ["/painel", "/agenda", "/clientes", "/disponibilidade", "/planos", "/configuracoes"]
const clientPrefixes = ["/minha-conta"]

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl
  const needsProfessional = matches(pathname, professionalPrefixes)
  const needsClient = matches(pathname, clientPrefixes)
  if (!needsProfessional && !needsClient) return NextResponse.next()

  const session = await readSession(request.cookies.get("liora_session")?.value)
  if (!session) {
    const url = request.nextUrl.clone()
    url.pathname = "/entrar"
    url.searchParams.set("next", pathname)
    return NextResponse.redirect(url)
  }
  if (needsProfessional && session.role !== "PROFESSIONAL") {
    return NextResponse.redirect(new URL("/minha-conta", request.url))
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
    "/minha-conta",
    "/minha-conta/:path*",
  ],
}
