import type { Prisma, PrismaClient } from "@prisma/client"
import { formatDateTime } from "./format"
import { getNotifier } from "./notifications"

type Db = PrismaClient | Prisma.TransactionClient

type ReminderInput = {
  appointmentId?: string
  packageId?: string
  kind: string
  channel: "EMAIL" | "WHATSAPP"
  scheduledFor: Date
  recipient: string
  preview: string
}

export async function scheduleForAppointment(
  db: Db,
  input: {
    appointmentId: string
    status: string
    startsAt: Date
    clientName: string
    professionalName: string
    email?: string | null
    phone?: string | null
    now?: Date
  },
) {
  const now = input.now ?? new Date()
  const when = formatDateTime(input.startsAt)
  const drafts: ReminderInput[] = []

  if (input.status === "CONFIRMED") {
    const scheduledFor = new Date(input.startsAt.getTime() - 24 * 60 * 60 * 1000)
    if (scheduledFor > now) {
      const preview = `Olá, ${input.clientName}. Sua sessão com ${input.professionalName} é amanhã (${when}). Se precisar reagendar, use o link da reserva.`
      if (input.email) drafts.push({ appointmentId: input.appointmentId, kind: "CONFIRM_24H", channel: "EMAIL", scheduledFor, recipient: input.email, preview })
      if (input.phone) drafts.push({ appointmentId: input.appointmentId, kind: "CONFIRM_24H", channel: "WHATSAPP", scheduledFor, recipient: input.phone, preview })
    }
  }

  if (input.status === "PENDING_PAYMENT") {
    const dayBefore = new Date(input.startsAt.getTime() - 2 * 60 * 60 * 1000)
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)
    const scheduledFor = dayBefore < tomorrow ? dayBefore : tomorrow
    if (scheduledFor > now && scheduledFor < input.startsAt) {
      const preview = `Olá, ${input.clientName}. O Pix da sessão com ${input.professionalName} (${when}) ainda está em aberto.`
      if (input.email) drafts.push({ appointmentId: input.appointmentId, kind: "DUE", channel: "EMAIL", scheduledFor, recipient: input.email, preview })
      if (input.phone) drafts.push({ appointmentId: input.appointmentId, kind: "DUE", channel: "WHATSAPP", scheduledFor, recipient: input.phone, preview })
    }
  }

  if (drafts.length === 0) return
  await db.reminder.createMany({ data: drafts.map((draft) => ({ ...draft, status: "SCHEDULED" })) })
}

export async function schedulePackageReminder(
  db: Db,
  input: {
    packageId: string
    nextDueAt: Date
    clientName: string
    title: string
    email?: string | null
    phone?: string | null
    now?: Date
  },
) {
  const now = input.now ?? new Date()
  const scheduledFor = new Date(input.nextDueAt.getTime() - 3 * 24 * 60 * 60 * 1000)
  if (scheduledFor <= now) return
  const preview = `Olá, ${input.clientName}. O pacote "${input.title}" vence em 3 dias.`
  const drafts: ReminderInput[] = []
  if (input.email) drafts.push({ packageId: input.packageId, kind: "DUE", channel: "EMAIL", scheduledFor, recipient: input.email, preview })
  if (input.phone) drafts.push({ packageId: input.packageId, kind: "DUE", channel: "WHATSAPP", scheduledFor, recipient: input.phone, preview })
  if (drafts.length === 0) return
  await db.reminder.createMany({ data: drafts.map((draft) => ({ ...draft, status: "SCHEDULED" })) })
}

export async function dispatchDueReminders(db: PrismaClient, now = new Date()) {
  const due = await db.reminder.findMany({
    where: { status: "SCHEDULED", scheduledFor: { lte: now } },
    orderBy: { scheduledFor: "asc" },
    take: 50,
  })
  const notifier = getNotifier()
  for (const reminder of due) {
    const channel = reminder.channel === "WHATSAPP" ? "WHATSAPP" : "EMAIL"
    const result = await notifier.send({ channel, to: reminder.recipient, body: reminder.preview })
    await db.reminder.update({
      where: { id: reminder.id },
      data: { status: result.status === "sent" ? "SENT" : "STUBBED", actionUrl: result.actionUrl },
    })
  }
  return due.length
}
