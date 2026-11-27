import { eachDate, weekdayOf, zonedTimeToUtc } from "./time"

export type Rule = { weekday: number; startMinute: number; endMinute: number }
export type ExceptionBlock = {
  date: string
  kind: string
  startMinute: number | null
  endMinute: number | null
  note?: string
}
export type BusyRange = { id?: string; startsAt: Date; endsAt: Date; status: string }

export type TimeSlot = { startsAt: Date; endsAt: Date; available: boolean }
export type ScheduleDay = { date: string; off: boolean; note: string; times: TimeSlot[] }

function overlaps(start: Date, end: Date, otherStart: Date, otherEnd: Date) {
  return start < otherEnd && end > otherStart
}

export function buildSchedule(input: {
  rules: Rule[]
  exceptions: ExceptionBlock[]
  appointments: BusyRange[]
  rangeStart: string
  rangeEnd: string
  sessionMinutes: number
  bufferMinutes?: number
  now?: Date
  ignoreAppointmentId?: string
}) {
  const now = input.now ?? new Date()
  const bufferMs = (input.bufferMinutes ?? 0) * 60_000
  const days: ScheduleDay[] = []

  for (const date of eachDate(input.rangeStart, input.rangeEnd)) {
    const fullDayOff = input.exceptions.find(
      (item) => item.date === date && item.kind === "OFF" && (item.startMinute == null || item.endMinute == null),
    )
    if (fullDayOff) {
      days.push({ date, off: true, note: fullDayOff.note ?? "Folga", times: [] })
      continue
    }

    const weekday = weekdayOf(date)
    const rules = input.rules.filter((rule) => rule.weekday === weekday).sort((a, b) => a.startMinute - b.startMinute)
    if (rules.length === 0) continue

    const times: TimeSlot[] = []
    for (const rule of rules) {
      for (let minute = rule.startMinute; minute + input.sessionMinutes <= rule.endMinute; minute += input.sessionMinutes) {
        const startsAt = zonedTimeToUtc(date, minute)
        const endsAt = new Date(startsAt.getTime() + input.sessionMinutes * 60_000)
        if (startsAt <= now) continue

        const blocked = input.exceptions.some((item) => {
          if (item.date !== date || item.kind !== "BLOCK" || item.startMinute == null || item.endMinute == null) return false
          const blockStart = zonedTimeToUtc(date, item.startMinute)
          const blockEnd = zonedTimeToUtc(date, item.endMinute)
          return overlaps(startsAt, endsAt, blockStart, blockEnd)
        })
        if (blocked) continue

        const busy = input.appointments.some((appointment) => {
          if (appointment.status === "CANCELLED") return false
          if (input.ignoreAppointmentId && appointment.id === input.ignoreAppointmentId) return false
          const busyEnd = new Date(appointment.endsAt.getTime() + bufferMs)
          return overlaps(startsAt, endsAt, appointment.startsAt, busyEnd)
        })
        times.push({ startsAt, endsAt, available: !busy })
      }
    }

    if (times.length > 0) days.push({ date, off: false, note: "", times })
  }

  return days
}
