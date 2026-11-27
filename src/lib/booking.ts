import { Prisma, type PrismaClient } from "@prisma/client"
import { accessOf } from "./billing"
import { BillingBlockedError, PayoutNotConnectedError, PlanLimitError, SlotTakenError, SlotUnavailableError } from "./errors"
import { splitAmount } from "./money"
import { getPaymentProvider } from "./payments"
import { collectorTokenFor } from "./payments/account"
import { providerName } from "./payments/types"
import { planLimit } from "./plans"
import { scheduleForAppointment } from "./reminders"
import { loadSchedule } from "./schedule"
import { buildSchedule } from "./slots"
import { addDays, saoPauloDate, zonedTimeToUtc } from "./time"

type Tx = Prisma.TransactionClient

export function slotKey(professionalId: string, startsAt: Date) {
  return `${professionalId}:${startsAt.toISOString()}`
}

function isUnique(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
}

function isBusy(error: unknown) {
  const message = error instanceof Error ? error.message : String(error)
  return message.includes("SQLITE_BUSY") || message.includes("database is locked")
}

async function withRetry<T>(run: () => Promise<T>) {
  let last: unknown
  for (let attempt = 0; attempt < 6; attempt += 1) {
    try {
      return await run()
    } catch (error) {
      if (!isBusy(error) || error instanceof SlotTakenError || error instanceof SlotUnavailableError || error instanceof PlanLimitError) {
        throw error
      }
      last = error
      await new Promise((resolve) => setTimeout(resolve, 30 * (attempt + 1)))
    }
  }
  throw last
}

async function assertOpenSlot(tx: Tx, input: { professionalId: string; startsAt: Date; now: Date; ignoreAppointmentId?: string; sessionMinutes?: number }) {
  const professional = await tx.professional.findUnique({
    where: { id: input.professionalId },
    include: { rules: true, user: true },
  })
  if (!professional) throw new SlotUnavailableError()

  const date = saoPauloDate(input.startsAt)
  const exceptions = await tx.availabilityException.findMany({ where: { professionalId: input.professionalId, date } })
  const dayStart = zonedTimeToUtc(date, 0)
  const dayEnd = zonedTimeToUtc(addDays(date, 1), 0)
  const appointments = await tx.appointment.findMany({
    where: {
      professionalId: input.professionalId,
      status: { not: "CANCELLED" },
      startsAt: { lt: dayEnd },
      endsAt: { gt: dayStart },
    },
  })
  const [day] = buildSchedule({
    rules: professional.rules,
    exceptions,
    appointments,
    rangeStart: date,
    rangeEnd: date,
    sessionMinutes: input.sessionMinutes ?? professional.sessionMinutes,
    bufferMinutes: professional.bufferMinutes,
    now: input.now,
    ignoreAppointmentId: input.ignoreAppointmentId,
  })
  const minutes = input.sessionMinutes ?? professional.sessionMinutes
  const endsAt = new Date(input.startsAt.getTime() + minutes * 60_000)
  const slot = day?.times.find((time) => time.startsAt.getTime() === input.startsAt.getTime())
  if (!day || day.off || !slot?.available) throw new SlotUnavailableError()
  const overlap = appointments.some((appointment) => {
    if (appointment.id === input.ignoreAppointmentId) return false
    const busyEnd = new Date(appointment.endsAt.getTime() + professional.bufferMinutes * 60_000)
    return input.startsAt < busyEnd && endsAt > appointment.startsAt
  })
  if (overlap) throw new SlotTakenError()
  return { professional, endsAt }
}

export type BookInput = {
  professionalId: string
  startsAt: Date
  now?: Date
  settlement?: "pix" | "paid"
  clientId?: string
  client?: { name: string; email: string; phone?: string | null; userId?: string | null }
  serviceId?: string
  enforceNotice?: boolean
  consentAt?: Date | null
}

export async function bookSlot(db: PrismaClient, input: BookInput) {
  const now = input.now ?? new Date()
  const settlement = input.settlement ?? "pix"
  const preview = await db.professional.findUnique({ where: { id: input.professionalId } })
  if (!preview) throw new SlotUnavailableError()
  if (accessOf(preview, now) === "blocked") throw new BillingBlockedError()

  let sessionMinutes = preview.sessionMinutes
  if (input.serviceId) {
    const service = await db.service.findFirst({ where: { id: input.serviceId, professionalId: preview.id, active: true } })
    if (!service) throw new SlotUnavailableError()
    sessionMinutes = service.durationMinutes
  }
  const gateNow = input.enforceNotice ? new Date(now.getTime() + preview.minNoticeHours * 60 * 60 * 1000) : now

  const email = input.client?.email.trim().toLowerCase()
  const existing = input.clientId
    ? await db.client.findFirst({ where: { id: input.clientId, professionalId: input.professionalId } })
    : email
      ? await db.client.findFirst({ where: { professionalId: input.professionalId, email } })
      : null
  if (input.clientId && !existing) throw new SlotUnavailableError()
  if (existing?.archived) throw new SlotUnavailableError()

  const date = saoPauloDate(input.startsAt)
  const previewSchedule = await loadSchedule(db, input.professionalId, date, date, { now: gateNow, sessionMinutes })
  const open = previewSchedule?.days[0]?.times.find((time) => time.startsAt.getTime() === input.startsAt.getTime())
  if (!open?.available) throw new SlotUnavailableError()

  const service = input.serviceId
    ? await db.service.findFirst({ where: { id: input.serviceId, professionalId: preview.id, active: true } })
    : null
  const priceCents = existing?.priceCents ?? service?.priceCents ?? preview.sessionPriceCents
  const split = splitAmount(priceCents)
  const dueDate = saoPauloDate(input.startsAt)
  const collector = providerName() === "mercadopago" ? await collectorTokenFor(db, preview) : null
  if (settlement === "pix" && providerName() === "mercadopago" && !collector) throw new PayoutNotConnectedError()
  const charge =
    settlement === "pix"
      ? await getPaymentProvider().createPixCharge({
          amountCents: priceCents,
          description: `Sessão com ${preview.professionLabel}`,
          externalReference: `slot_${preview.id}_${input.startsAt.getTime()}`,
          dueDate,
          payer: { name: existing?.name ?? input.client?.name ?? "Cliente", email: existing?.email ?? email, phone: existing?.phone ?? input.client?.phone },
          split: { feeCents: split.feeCents, netCents: split.netCents },
          collectorAccessToken: collector,
        })
      : null

  try {
    return await withRetry(() =>
      db.$transaction(async (tx) => {
        const { professional, endsAt } = await assertOpenSlot(tx, { professionalId: input.professionalId, startsAt: input.startsAt, now: gateNow, sessionMinutes })
        let client = existing
          ? await tx.client.findFirst({ where: { id: existing.id, professionalId: input.professionalId } })
          : email
            ? await tx.client.findFirst({ where: { professionalId: input.professionalId, email } })
            : null
        if (client?.archived) throw new SlotUnavailableError()
        if (!client) {
          if (!input.client) throw new SlotUnavailableError()
          const current = await tx.client.count({ where: { professionalId: input.professionalId, archived: false } })
          const limit = planLimit(professional.plan)
          if (current >= limit) throw new PlanLimitError(limit, current)
          client = await tx.client.create({
            data: {
              professionalId: input.professionalId,
              userId: input.client.userId || null,
              name: input.client.name.trim(),
              email,
              phone: input.client.phone?.trim() || null,
            },
          })
        }

        const appointment = await tx.appointment.create({
          data: {
            professionalId: input.professionalId,
            clientId: client.id,
            startsAt: input.startsAt,
            endsAt,
            status: settlement === "paid" ? "CONFIRMED" : "PENDING_PAYMENT",
            priceCents,
            serviceId: input.serviceId,
            consentAt: input.consentAt,
            activeSlotKey: slotKey(input.professionalId, input.startsAt),
          },
        })
        const payment = await tx.payment.create({
          data: {
            appointmentId: appointment.id,
            professionalId: input.professionalId,
            clientId: client.id,
            kind: "SESSION",
            amountCents: priceCents,
            feeCents: split.feeCents,
            netCents: split.netCents,
            status: settlement === "paid" ? "PAID" : "PENDING",
            provider: charge?.provider ?? "manual",
            providerChargeId: charge?.providerChargeId,
            pixCopyPaste: charge?.pixCopyPaste || null,
            checkoutUrl: charge?.checkoutUrl,
            paidAt: settlement === "paid" ? now : null,
          },
        })
        return { appointment, payment, client, professional }
      }),
    )
  } catch (error) {
    if (isUnique(error)) throw new SlotTakenError()
    throw error
  }
}

export async function attachBookingReminders(db: PrismaClient, booking: Awaited<ReturnType<typeof bookSlot>>, now?: Date) {
  const full = await db.professional.findUnique({ where: { id: booking.professional.id }, include: { user: true } })
  await scheduleForAppointment(db, {
    appointmentId: booking.appointment.id,
    status: booking.appointment.status,
    startsAt: booking.appointment.startsAt,
    clientName: booking.client.name,
    professionalName: full?.user.name ?? "profissional",
    email: booking.client.email,
    phone: booking.client.phone,
    now,
  })
}

export async function cancelAppointment(db: PrismaClient, input: { appointmentId?: string; manageToken?: string; professionalId?: string }) {
  const appointment = input.manageToken
    ? await db.appointment.findUnique({ where: { manageToken: input.manageToken } })
    : input.appointmentId
      ? await db.appointment.findUnique({ where: { id: input.appointmentId } })
      : null
  if (!appointment || appointment.status === "CANCELLED") throw new Error("Sessão não encontrada.")
  if (input.professionalId && appointment.professionalId !== input.professionalId) throw new Error("Sessão não encontrada.")
  if (appointment.status === "COMPLETED") throw new Error("Esta sessão já foi concluída.")

  await db.$transaction([
    db.appointment.update({
      where: { id: appointment.id },
      data: { status: "CANCELLED", activeSlotKey: null },
    }),
    db.payment.updateMany({
      where: { appointmentId: appointment.id, status: "PENDING" },
      data: { status: "CANCELED" },
    }),
    db.reminder.updateMany({
      where: { appointmentId: appointment.id, status: "SCHEDULED" },
      data: { status: "CANCELED" },
    }),
  ])
}

export async function rescheduleAppointment(db: PrismaClient, input: { manageToken: string; startsAt: Date; now?: Date }) {
  const now = input.now ?? new Date()
  const current = await db.appointment.findUnique({
    where: { manageToken: input.manageToken },
    include: { client: true, professional: { include: { user: true } } },
  })
  if (!current || current.status === "CANCELLED") throw new Error("Sessão não encontrada.")
  if (current.status === "COMPLETED") throw new Error("Esta sessão já foi concluída.")

  try {
    const updated = await withRetry(() =>
      db.$transaction(async (tx) => {
        const { endsAt } = await assertOpenSlot(tx, {
          professionalId: current.professionalId,
          startsAt: input.startsAt,
          now,
          ignoreAppointmentId: current.id,
        })
        return tx.appointment.update({
          where: { id: current.id },
          data: {
            startsAt: input.startsAt,
            endsAt,
            activeSlotKey: slotKey(current.professionalId, input.startsAt),
          },
        })
      }),
    )
    await db.reminder.deleteMany({ where: { appointmentId: current.id, status: "SCHEDULED" } })
    await scheduleForAppointment(db, {
      appointmentId: current.id,
      status: updated.status,
      startsAt: updated.startsAt,
      clientName: current.client.name,
      professionalName: current.professional.user.name,
      email: current.client.email,
      phone: current.client.phone,
      now,
    })
    return updated
  } catch (error) {
    if (isUnique(error)) throw new SlotTakenError()
    throw error
  }
}

export async function completeAppointment(db: PrismaClient, input: { appointmentId: string; professionalId: string }) {
  const appointment = await db.appointment.findFirst({
    where: { id: input.appointmentId, professionalId: input.professionalId },
  })
  if (!appointment) throw new Error("Sessão não encontrada.")
  if (appointment.status !== "CONFIRMED") throw new Error("Só uma sessão confirmada pode ser concluída.")
  await db.appointment.update({ where: { id: appointment.id }, data: { status: "COMPLETED" } })
}
