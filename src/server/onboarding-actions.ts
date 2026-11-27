"use server"

import { redirect } from "next/navigation"
import { prisma } from "@/lib/db"
import { slugify } from "@/lib/format"
import { PROFESSIONS } from "@/lib/labels"
import { parseReais } from "@/lib/money"
import { requireProfessional } from "@/lib/session"
import { parseMinute } from "@/lib/time"

export async function finishOnboarding(_state: { error: string }, formData: FormData): Promise<{ error: string }> {
  const { professional } = await requireProfessional()
  const profession = String(formData.get("profession") ?? "")
  const option = PROFESSIONS.find((item) => item.id === profession)
  const bio = String(formData.get("bio") ?? "").trim()
  const headline = String(formData.get("headline") ?? "").trim()
  const city = String(formData.get("city") ?? "").trim()
  const slug = slugify(String(formData.get("slug") ?? ""))
  const photoUrl = String(formData.get("photoUrl") ?? "")
  const walletId = String(formData.get("walletId") ?? "").trim()
  const minNoticeHours = Number(formData.get("minNoticeHours") ?? 2)
  const bufferMinutes = Number(formData.get("bufferMinutes") ?? 0)
  const cancelHours = Number(formData.get("cancelHours") ?? 12)
  const cancelPolicy = String(formData.get("cancelPolicy") ?? "").trim()
  if (!option) return { error: "Escolha a profissão." }
  if (bio.length < 20) return { error: "Conte em pelo menos uma frase como você atende." }
  if (!city || !slug) return { error: "Cidade e link público são obrigatórios." }
  if (photoUrl.length > 400_000) return { error: "A foto passou de 300 KB. Escolha uma imagem menor." }
  const clash = await prisma.professional.findFirst({ where: { slug, NOT: { id: professional.id } } })
  if (clash) return { error: "Esse link público já está em uso." }

  const services: { name: string; durationMinutes: number; priceCents: number; mode: string }[] = []
  for (let index = 0; index < 6; index += 1) {
    const name = String(formData.get(`serviceName${index}`) ?? "").trim()
    if (!name) continue
    const durationMinutes = Number(formData.get(`serviceMinutes${index}`) ?? 50)
    const priceCents = parseReais(String(formData.get(`servicePrice${index}`) ?? ""))
    const mode = String(formData.get(`serviceMode${index}`) ?? "IN_PERSON")
    if (!priceCents || priceCents < 100) return { error: `Informe o preço de ${name}.` }
    if (![30, 40, 50, 60, 90].includes(durationMinutes)) return { error: `Duração inválida em ${name}.` }
    services.push({ name, durationMinutes, priceCents, mode: mode === "ONLINE" ? "ONLINE" : "IN_PERSON" })
  }
  if (services.length === 0) return { error: "Cadastre pelo menos um serviço." }

  const rules: { weekday: number; startMinute: number; endMinute: number }[] = []
  for (const day of [0, 1, 2, 3, 4, 5, 6]) {
    if (formData.get(`day${day}`) !== "on") continue
    const start = parseMinute(String(formData.get(`start${day}`) ?? "09:00"))
    const end = parseMinute(String(formData.get(`end${day}`) ?? "18:00"))
    if (start == null || end == null || end - start < services[0].durationMinutes) return { error: "Revise o horário de um dos dias." }
    rules.push({ weekday: day, startMinute: start, endMinute: end })
  }
  if (rules.length === 0) return { error: "Marque pelo menos um dia de atendimento." }

  await prisma.$transaction([
    prisma.service.deleteMany({ where: { professionalId: professional.id } }),
    prisma.availabilityRule.deleteMany({ where: { professionalId: professional.id } }),
    prisma.professional.update({
      where: { id: professional.id },
      data: {
        profession: option.id,
        professionLabel: option.label,
        bio,
        headline: headline || `${option.label} particular`,
        city,
        slug,
        photoUrl: photoUrl || null,
        walletId: walletId || null,
        minNoticeHours: Number.isFinite(minNoticeHours) ? minNoticeHours : 2,
        bufferMinutes: Number.isFinite(bufferMinutes) ? bufferMinutes : 0,
        cancelHours: Number.isFinite(cancelHours) ? cancelHours : 12,
        cancelPolicy: cancelPolicy || professional.cancelPolicy,
        sessionPriceCents: services[0].priceCents,
        sessionMinutes: services[0].durationMinutes,
        onboardingComplete: true,
        published: true,
        services: { create: services },
        rules: { create: rules },
      },
    }),
  ])
  redirect("/painel?evento=trial")
}
