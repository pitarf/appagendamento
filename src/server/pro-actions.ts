"use server"

import { redirect } from "next/navigation"
import { actionError, type ActionState } from "@/lib/action-state"
import { encryptNote } from "@/lib/crypto"
import { attachBookingReminders, bookSlot, cancelAppointment, completeAppointment } from "@/lib/booking"
import { prisma } from "@/lib/db"
import { WEEKDAYS } from "@/lib/labels"
import { slugify } from "@/lib/format"
import { parseReais, splitAmount } from "@/lib/money"
import { getPaymentProvider } from "@/lib/payments"
import { collectorTokenFor } from "@/lib/payments/account"
import { providerName } from "@/lib/payments/types"
import { isPlanId, planById } from "@/lib/plans"
import { schedulePackageReminder } from "@/lib/reminders"
import { requireProfessional } from "@/lib/session"
import { parseMinute, zonedTimeToUtc } from "@/lib/time"

export async function saveAvailability(_state: ActionState, formData: FormData): Promise<ActionState> {
  const { professional } = await requireProfessional()
  const rules: { weekday: number; startMinute: number; endMinute: number }[] = []

  for (const day of WEEKDAYS) {
    const periods: { startMinute: number; endMinute: number }[] = []
    for (const period of [1, 2]) {
      if (formData.get(`d${day.id}p${period}`) !== "on") continue
      const start = parseMinute(String(formData.get(`d${day.id}p${period}s`) ?? ""))
      const end = parseMinute(String(formData.get(`d${day.id}p${period}e`) ?? ""))
      if (start == null || end == null || end - start < professional.sessionMinutes) {
        return { error: `${day.long}: o período ${period} precisa caber uma sessão de ${professional.sessionMinutes} min.` }
      }
      periods.push({ startMinute: start, endMinute: end })
    }
    periods.sort((a, b) => a.startMinute - b.startMinute)
    if (periods.length === 2 && periods[0].endMinute > periods[1].startMinute) {
      return { error: `${day.long}: os dois períodos se sobrepõem.` }
    }
    for (const period of periods) rules.push({ weekday: day.id, ...period })
  }

  await prisma.$transaction([
    prisma.availabilityRule.deleteMany({ where: { professionalId: professional.id } }),
    prisma.availabilityRule.createMany({ data: rules.map((rule) => ({ ...rule, professionalId: professional.id })) }),
  ])
  return { ok: "Grade salva. A página pública já usa estes horários." }
}

export async function addException(_state: ActionState, formData: FormData): Promise<ActionState> {
  const { professional } = await requireProfessional()
  const date = String(formData.get("date") ?? "")
  const kind = String(formData.get("kind") ?? "OFF")
  const note = String(formData.get("note") ?? "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Escolha a data." }
  if (kind !== "OFF" && kind !== "BLOCK") return { error: "Tipo de exceção inválido." }

  let startMinute: number | null = null
  let endMinute: number | null = null
  if (kind === "BLOCK") {
    startMinute = parseMinute(String(formData.get("start") ?? ""))
    endMinute = parseMinute(String(formData.get("end") ?? ""))
    if (startMinute == null || endMinute == null || endMinute <= startMinute) {
      return { error: "Informe o intervalo do bloqueio." }
    }
  }

  await prisma.availabilityException.create({
    data: { professionalId: professional.id, date, kind, note, startMinute, endMinute },
  })
  return { ok: kind === "OFF" ? "Folga marcada." : "Bloqueio marcado." }
}

export async function deleteException(formData: FormData) {
  const { professional } = await requireProfessional()
  const id = String(formData.get("id") ?? "")
  await prisma.availabilityException.deleteMany({ where: { id, professionalId: professional.id } })
  redirect("/disponibilidade")
}

export async function createClient(_state: ActionState, formData: FormData): Promise<ActionState> {
  const { professional } = await requireProfessional()
  const name = String(formData.get("name") ?? "").trim()
  const emailRaw = String(formData.get("email") ?? "").trim().toLowerCase()
  const phone = String(formData.get("phone") ?? "").trim()
  const notes = String(formData.get("privateNotes") ?? "").trim()
  const priceRaw = String(formData.get("price") ?? "").trim()
  const priceCents = priceRaw ? parseReais(priceRaw) : null
  if (name.length < 3) return { error: "Informe o nome do cliente." }
  if (priceRaw && priceCents == null) return { error: "Valor inválido. Use 150,00." }
  const email = emailRaw || null

  const current = await prisma.client.count({ where: { professionalId: professional.id, archived: false } })
  const limit = planById(professional.plan).maxClients
  if (current >= limit) {
    return { error: `O plano ${planById(professional.plan).name} permite até ${limit} clientes.` }
  }

  try {
    await prisma.client.create({
      data: {
        professionalId: professional.id,
        name,
        email,
        phone: phone || null,
        priceCents,
        privateNotes: encryptNote(notes),
      },
    })
  } catch {
    return { error: "Já existe um cliente com esse e-mail." }
  }
  return { ok: "Cliente cadastrado." }
}

export async function updateClient(_state: ActionState, formData: FormData): Promise<ActionState> {
  const { professional } = await requireProfessional()
  const id = String(formData.get("id") ?? "")
  const name = String(formData.get("name") ?? "").trim()
  const emailRaw = String(formData.get("email") ?? "").trim().toLowerCase()
  const phone = String(formData.get("phone") ?? "").trim()
  const notes = String(formData.get("privateNotes") ?? "")
  const priceRaw = String(formData.get("price") ?? "").trim()
  const priceCents = priceRaw ? parseReais(priceRaw) : null
  if (name.length < 3) return { error: "Informe o nome." }
  if (priceRaw && priceCents == null) return { error: "Valor inválido. Use 160,00." }

  try {
    const updated = await prisma.client.updateMany({
      where: { id, professionalId: professional.id },
      data: { name, email: emailRaw || null, phone: phone || null, priceCents, privateNotes: encryptNote(notes) },
    })
    if (updated.count === 0) return { error: "Cliente não encontrado." }
  } catch {
    return { error: "Já existe um cliente com esse e-mail." }
  }
  return { ok: "Ficha atualizada. As anotações continuam só com você." }
}

export async function setClientArchived(formData: FormData) {
  const { professional } = await requireProfessional()
  const id = String(formData.get("id") ?? "")
  const archived = String(formData.get("archived") ?? "") === "true"
  if (!archived) {
    const current = await prisma.client.count({ where: { professionalId: professional.id, archived: false } })
    if (current >= planById(professional.plan).maxClients) {
      redirect(`/clientes/${id}?erro=${encodeURIComponent("Reativar este cliente estoura o limite do plano.")}`)
    }
  }
  await prisma.client.updateMany({ where: { id, professionalId: professional.id }, data: { archived } })
  redirect(`/clientes/${id}`)
}

export async function bookForClient(_state: ActionState, formData: FormData): Promise<ActionState> {
  const { professional } = await requireProfessional()
  const clientId = String(formData.get("clientId") ?? "")
  const startsAt = new Date(String(formData.get("startsAt") ?? ""))
  const settlement = formData.get("settlement") === "paid" ? "paid" : "pix"
  if (!clientId || Number.isNaN(startsAt.getTime())) return { error: "Escolha cliente e horário." }
  let paymentId = ""
  try {
    const booking = await bookSlot(prisma, { professionalId: professional.id, clientId, startsAt, settlement })
    await attachBookingReminders(prisma, booking)
    paymentId = booking.payment.id
  } catch (error) {
    return actionError(error)
  }
  redirect(settlement === "pix" ? `/pagamento/${paymentId}` : "/agenda")
}

export async function cancelOwnAppointment(formData: FormData) {
  const { professional } = await requireProfessional()
  const appointmentId = String(formData.get("appointmentId") ?? "")
  try {
    await cancelAppointment(prisma, { appointmentId, professionalId: professional.id })
  } catch (error) {
    const message = actionError(error).error ?? "Não foi possível cancelar."
    redirect(`/agenda?erro=${encodeURIComponent(message)}`)
  }
  redirect("/agenda")
}

export async function completeOwnAppointment(formData: FormData) {
  const { professional } = await requireProfessional()
  const appointmentId = String(formData.get("appointmentId") ?? "")
  try {
    await completeAppointment(prisma, { appointmentId, professionalId: professional.id })
  } catch (error) {
    const message = actionError(error).error ?? "Não foi possível concluir."
    redirect(`/agenda?erro=${encodeURIComponent(message)}`)
  }
  redirect("/agenda")
}

export async function changePlan(formData: FormData) {
  const { professional } = await requireProfessional()
  const plan = String(formData.get("plan") ?? "")
  if (!isPlanId(plan)) redirect("/planos?erro=Plano%20inv%C3%A1lido")
  const next = planById(plan)
  const current = await prisma.client.count({ where: { professionalId: professional.id, archived: false } })
  if (current > next.maxClients) {
    redirect(`/planos?erro=${encodeURIComponent(`Você tem ${current} clientes. O plano ${next.name} cabe ${next.maxClients}.`)}`)
  }
  const user = await prisma.user.findUniqueOrThrow({ where: { id: professional.userId } })
  const billing = await getPaymentProvider().startPlatformPlan({
    plan,
    amountCents: next.priceCents,
    professionalId: professional.id,
    payerName: user.name,
    payerEmail: user.email,
  })
  const periodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
  await prisma.$transaction([
    prisma.professional.update({ where: { id: professional.id }, data: { plan, planStatus: "ACTIVE" } }),
    prisma.platformSubscription.create({
      data: {
        professionalId: professional.id,
        plan,
        status: "ACTIVE",
        provider: billing.provider,
        providerSubscriptionId: billing.providerSubscriptionId,
        currentPeriodEnd: periodEnd,
      },
    }),
  ])
  redirect("/planos?ok=1")
}

export async function saveProfile(_state: ActionState, formData: FormData): Promise<ActionState> {
  const { professional } = await requireProfessional()
  const name = String(formData.get("name") ?? "").trim()
  const headline = String(formData.get("headline") ?? "").trim()
  const bio = String(formData.get("bio") ?? "").trim()
  const city = String(formData.get("city") ?? "").trim()
  const registry = String(formData.get("registry") ?? "").trim()
  const slug = slugify(String(formData.get("slug") ?? ""))
  const price = parseReais(String(formData.get("price") ?? ""))
  const sessionMinutes = Number(formData.get("sessionMinutes"))
  if (name.length < 3) return { error: "Informe seu nome." }
  if (!slug) return { error: "O link público precisa de um endereço." }
  if (price == null || price < 100) return { error: "Informe o valor da sessão." }
  if (![40, 50, 60].includes(sessionMinutes)) return { error: "A duração deve ser 40, 50 ou 60 minutos." }
  const clash = await prisma.professional.findFirst({ where: { slug, NOT: { id: professional.id } } })
  if (clash) return { error: "Esse link público já está em uso." }

  await prisma.$transaction([
    prisma.user.update({ where: { id: professional.userId }, data: { name } }),
    prisma.professional.update({
      where: { id: professional.id },
      data: {
        headline,
        bio,
        city,
        registry: registry || null,
        slug,
        sessionPriceCents: price,
        sessionMinutes,
      },
    }),
  ])
  return { ok: "Perfil atualizado." }
}

export async function createPackage(_state: ActionState, formData: FormData): Promise<ActionState> {
  const { professional } = await requireProfessional()
  const clientId = String(formData.get("clientId") ?? "")
  const title = String(formData.get("title") ?? "").trim()
  const monthly = parseReais(String(formData.get("monthly") ?? ""))
  const sessions = Number(formData.get("sessions") ?? "")
  const due = String(formData.get("nextDue") ?? "")
  const client = await prisma.client.findFirst({ where: { id: clientId, professionalId: professional.id } })
  if (!client) return { error: "Cliente não encontrado." }
  if (title.length < 3) return { error: "Dê um nome ao pacote." }
  if (monthly == null || monthly < 100) return { error: "Informe o valor mensal." }
  if (!Number.isInteger(sessions) || sessions < 1 || sessions > 30) return { error: "Informe as sessões do mês." }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return { error: "Informe o próximo vencimento." }

  const split = splitAmount(monthly)
  const collector = providerName() === "mercadopago" ? await collectorTokenFor(prisma, professional) : null
  if (providerName() === "mercadopago" && !collector) return { error: "Conecte o Mercado Pago em Configurações para receber de clientes." }
  const recurring = await getPaymentProvider().createRecurringPix({
    amountCents: monthly,
    description: title,
    externalReference: `pkg_${client.id}_${due}`,
    nextDueDate: due,
    payer: { name: client.name, email: client.email, phone: client.phone },
    split: { feeCents: split.feeCents, netCents: split.netCents },
    collectorAccessToken: collector,
  })
  const nextDueAt = zonedTimeToUtc(due, 9 * 60)
  const created = await prisma.package.create({
    data: {
      professionalId: professional.id,
      clientId: client.id,
      title,
      monthlyCents: monthly,
      sessionsPerMonth: sessions,
      status: "ACTIVE",
      nextDueAt,
      providerSubscriptionId: recurring.providerSubscriptionId,
    },
  })
  await schedulePackageReminder(prisma, {
    packageId: created.id,
    nextDueAt,
    clientName: client.name,
    title,
    email: client.email,
    phone: client.phone,
  })
  return { ok: recurring.provider === "mercadopago" ? "Pacote criado. O cliente autoriza a mensalidade no Mercado Pago." : "Pacote criado. No sandbox, nada é enviado a um banco." }
}
