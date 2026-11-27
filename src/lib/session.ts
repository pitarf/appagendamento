import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { prisma } from "./db"
import { COOKIE, cookieBase, readSession, signSession, type SessionPayload } from "./jwt"

export async function getSession() {
  const store = await cookies()
  return readSession(store.get(COOKIE)?.value)
}

export async function setSessionCookie(payload: SessionPayload) {
  const token = await signSession(payload)
  const store = await cookies()
  store.set(COOKIE, token, cookieBase())
}

export async function clearSessionCookie() {
  const store = await cookies()
  store.delete(COOKIE)
}

export async function requireProfessional() {
  const session = await getSession()
  if (!session) redirect("/entrar")
  if (session.role !== "PROFESSIONAL") redirect("/minha-conta")
  const professional = await prisma.professional.findUnique({
    where: { userId: session.uid },
    include: { user: true },
  })
  if (!professional) redirect("/entrar")
  return { session, professional }
}

export async function requireSuperadmin() {
  const session = await getSession()
  if (!session) redirect("/entrar")
  if (session.role !== "SUPERADMIN") redirect("/painel")
  return session
}

export async function requireClient() {
  const session = await getSession()
  if (!session) redirect("/entrar")
  if (session.role !== "CLIENT") redirect("/painel")
  return session
}
