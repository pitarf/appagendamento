"use server"

import { hash, compare } from "bcryptjs"
import { redirect } from "next/navigation"
import { actionError, type ActionState } from "@/lib/action-state"
import { prisma } from "@/lib/db"
import { PROFESSIONS } from "@/lib/labels"
import { slugify } from "@/lib/format"
import { parseReais } from "@/lib/money"
import { clearSessionCookie, setSessionCookie } from "@/lib/session"

function emailOf(formData: FormData) {
  return String(formData.get("email") ?? "").trim().toLowerCase()
}

export async function login(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = emailOf(formData)
  const password = String(formData.get("password") ?? "")
  const user = await prisma.user.findUnique({ where: { email } })
  if (!user || !(await compare(password, user.passwordHash))) {
    return { error: "E-mail ou senha não conferem." }
  }
  if (user.role !== "PROFESSIONAL" && user.role !== "CLIENT") {
    return { error: "Esta conta não pode entrar." }
  }
  await setSessionCookie({ uid: user.id, role: user.role, name: user.name })
  const next = String(formData.get("next") ?? "")
  const fallback = user.role === "CLIENT" ? "/minha-conta" : "/painel"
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
  const profession = String(formData.get("profession") ?? "")
  const city = String(formData.get("city") ?? "").trim()
  const price = parseReais(String(formData.get("price") ?? ""))
  const requestedSlug = slugify(String(formData.get("slug") ?? "") || name)
  const option = PROFESSIONS.find((item) => item.id === profession)

  if (name.length < 3) return { error: "Diga seu nome completo." }
  if (!email.includes("@")) return { error: "Informe um e-mail válido." }
  if (password.length < 8) return { error: "A senha precisa ter pelo menos 8 caracteres." }
  if (!option) return { error: "Escolha a profissão." }
  if (!city) return { error: "Informe a cidade." }
  if (price == null || price < 100) return { error: "Informe o valor da sessão." }
  if (!requestedSlug) return { error: "Não foi possível criar o link público." }

  try {
    const passwordHash = await hash(password, 8)
    let slug = requestedSlug
    const taken = await prisma.professional.findUnique({ where: { slug } })
    if (taken) slug = `${requestedSlug}-${Math.floor(100 + Math.random() * 900)}`

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "PROFESSIONAL",
        professional: {
          create: {
            slug,
            profession: option.id,
            professionLabel: option.label,
            headline: `${option.label} · atendimento particular`,
            bio: "",
            city,
            sessionPriceCents: price,
            sessionMinutes: 50,
            plan: "START",
            planStatus: "ACTIVE",
            rules: {
              create: [1, 2, 3, 4, 5].flatMap((weekday) => [
                { weekday, startMinute: 9 * 60, endMinute: 12 * 60 },
                { weekday, startMinute: 14 * 60, endMinute: 18 * 60 },
              ]),
            },
            subscriptions: {
              create: {
                plan: "START",
                status: "ACTIVE",
                provider: "mock",
                providerSubscriptionId: `local_${Date.now()}`,
                currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
              },
            },
          },
        },
      },
    })
    await setSessionCookie({ uid: user.id, role: "PROFESSIONAL", name: user.name })
  } catch (error) {
    if (error instanceof Error && error.message.includes("Unique constraint")) {
      return { error: "Já existe uma conta com esse e-mail." }
    }
    return actionError(error)
  }
  redirect("/disponibilidade")
}
