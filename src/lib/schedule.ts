import type { Prisma, PrismaClient } from "@prisma/client"
import { buildSchedule } from "./slots"
import { addDays, zonedTimeToUtc } from "./time"

type Db = PrismaClient | Prisma.TransactionClient

export async function loadSchedule(
  db: Db,
  professionalId: string,
  rangeStart: string,
  rangeEnd: string,
  options?: { now?: Date; ignoreAppointmentId?: string; sessionMinutes?: number; bufferMinutes?: number },
) {
  const professional = await db.professional.findUnique({
    where: { id: professionalId },
    include: {
      rules: true,
      exceptions: { where: { date: { gte: rangeStart, lte: rangeEnd } } },
      user: true,
    },
  })
  if (!professional) return null

  const windowStart = zonedTimeToUtc(rangeStart, 0)
  const windowEnd = zonedTimeToUtc(addDays(rangeEnd, 1), 0)
  const appointments = await db.appointment.findMany({
    where: {
      professionalId,
      status: { not: "CANCELLED" },
      startsAt: { lt: windowEnd },
      endsAt: { gt: windowStart },
    },
    include: { client: true, payment: true },
    orderBy: { startsAt: "asc" },
  })

  const days = buildSchedule({
    rules: professional.rules,
    exceptions: professional.exceptions,
    appointments,
    rangeStart,
    rangeEnd,
    sessionMinutes: options?.sessionMinutes ?? professional.sessionMinutes,
    bufferMinutes: options?.bufferMinutes ?? professional.bufferMinutes,
    now: options?.now,
    ignoreAppointmentId: options?.ignoreAppointmentId,
  })

  return { professional, days, appointments }
}
