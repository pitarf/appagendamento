"use server"

import { createHash, randomBytes } from "node:crypto"
import { hash, compare } from "bcryptjs"
import { redirect } from "next/navigation"
import { actionError, type ActionState } from "@/lib/action-state"
import { prisma } from "@/lib/db"
import { appUrl, sendTransactionalEmail } from "@/lib/email"
import { slugify } from "@/lib/format"
import { clientIp, consumeLimit } from "@/lib/ratelimit"
import { clearSessionCookie, setSessionCookie } from "@/lib/session"
import type { SessionPayload } from "@/lib/jwt"

function emailOf(formData: FormData) {
  return String(formData.get("email") ?? "").trim().toLowerCase()
}

function asRole(role: string): SessionPayload["role"] | null {
  if (role === "PROFESSIONAL" || role === "CLIENT" || role === "SUPERADMIN") return role
  return null
}

function issueToken() {
  const token = randomBytes(32).toString("hex")
  const tokenHash = createHash("sha256").update(token).digest("hex")
  return { token, tokenHash }
}

async function sendVerify(userId: string, email: string, name: string) {
  const { token, tokenHash } = issueToken()
  await prisma.authToken.create({
    data: { userId, purpose: "VERIFY", tokenHash, expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24) },
  })
  const link = `${appUrl()}/verificar?token=${token}`
  await sendTransactionalEmail({
    to: email,
    subject: "Confirme seu e-mail na Liora",
    text: `Olá, ${name}. Confirme seu e-mail para publicar sua agenda: ${link}`,
  })
  return link
}

export async function login(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = emailOf(formData)
  const password = String(formData.get("password") ?? "")
  const ip = await clientIp()
  const gate = await consumeLimit(`login:${ip}:${email}`, 8, 15 * 60 * 1000)
  if (!gate.ok) return { error: "Muitas tentativas. Espere alguns minutos e tente de novo." }
  const user = await prisma.user.findUnique({ where: { email } })
  const role = user ? asRole(user.role) : null
  if (!user || !role || !(await compare(password, user.passwordHash))) {
    return { error: "E-mail ou senha não conferem." }
  }
  await setSessionCookie({ uid: user.id, role, name: user.name })
  const next = String(formData.get("next") ?? "")
  const fallback = role === "CLIENT" ? "/minha-conta" : role === "SUPERADMIN" ? "/admin" : "/painel"
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : fallback)
}

export async function logout() {
  await clearSessionCookie()
  redirect("/entrar")
}

export async function register(_state: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim()
  const email = emailOf(formData)
  const password = String(formData.get("password") ?? "")
  if (formData.get("terms") !== "on") return { error: "Aceite os termos e a política de privacidade para criar a conta." }
  if (name.length < 3) return { error: "Diga seu nome completo." }
  if (!email.includes("@")) return { error: "Informe um e-mail válido." }
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." }
  const gate = await consumeLimit(`register:${await clientIp()}`, 5, 60 * 60 * 1000)
  if (!gate.ok) return { error: "Muitos cadastros a partir desta rede. Tente mais tarde." }

  const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
  let devLink = ""
  try {
    const passwordHash = await hash(password, 8)
    let slug = slugify(name) || "consultorio"
    if (await prisma.professional.findUnique({ where: { slug } })) slug = `${slug}-${Math.floor(100 + Math.random() * 900)}`
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "PROFESSIONAL",
        professional: {
          create: {
            slug,
            profession: "PSYCHOLOGIST",
            professionLabel: "Psicólogo",
            headline: "Atendimento particular",
            bio: "",
            city: "",
            sessionPriceCents: 15000,
            sessionMinutes: 50,
            plan: "MEDIO",
            planStatus: "TRIALING",
            billingStatus: "TRIALING",
            trialEndsAt,
            periodEndsAt: trialEndsAt,
            onboardingComplete: false,
            published: false,
            subscriptions: {
              create: {
                plan: "MEDIO",
                interval: "MONTHLY",
                status: "TRIALING",
                provider: "mock",
                currentPeriodEnd: trialEndsAt,
              },
            },
          },
        },
      },
    })
    devLink = await sendVerify(user.id, email, name)
    await setSessionCookie({ uid: user.id, role: "PROFESSIONAL", name: user.name })
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) return { error: "Já existe uma conta com esse e-mail." }
    return actionError(error)
  }
  const extra = process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY ? `&dev=${encodeURIComponent(devLink)}` : ""
  redirect(`/comecar?evento=cadastro${extra}`)
}

export async function requestPasswordReset(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = emailOf(formData)
  if (!email.includes("@")) return { error: "Informe o e-mail da conta." }
  const gate = await consumeLimit(`reset:${email}`, 3, 60 * 60 * 1000)
  if (!gate.ok) return { error: "Já enviamos um link recentemente. Olhe a caixa de entrada." }
  const user = await prisma.user.findUnique({ where: { email } })
  if (user) {
    const { token, tokenHash } = issueToken()
    await prisma.authToken.create({
      data: { userId: user.id, purpose: "RESET", tokenHash, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
    })
    const link = `${appUrl()}/redefinir?token=${token}`
    await sendTransactionalEmail({
      to: email,
      subject: "Redefinir senha da Liora",
      text: `Use este link em até 1 hora para criar uma nova senha: ${link}`,
    })
    if (process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY) return { ok: link }
  }
  return { ok: "Se existir uma conta com esse e-mail, enviamos o link de redefinição." }
}

export async function resetPassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  const token = String(formData.get("token") ?? "")
  const password = String(formData.get("password") ?? "")
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." }
  const tokenHash = createHash("sha256").update(token).digest("hex")
  const row = await prisma.authToken.findUnique({ where: { tokenHash } })
  if (!row || row.purpose !== "RESET" || row.usedAt || row.expiresAt < new Date()) return { error: "Este link expirou. Peça outro." }
  await prisma.user.update({ where: { id: row.userId }, data: { passwordHash: await hash(password, 8) } })
  await prisma.authToken.update({ where: { id: row.id }, data: { usedAt: new Date() } })
  redirect("/entrar?senha=1")
}
