export const TZ = "America/Sao_Paulo"
const OFFSET = "-03:00"

const WEEKDAY: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

export function pad(value: number) {
  return String(value).padStart(2, "0")
}

export function saoPauloParts(date: Date) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    weekday: "short",
  })
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]))
  let hour = Number(parts.hour)
  if (hour === 24) hour = 0
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    hour,
    minute: Number(parts.minute),
    weekday: WEEKDAY[parts.weekday] ?? 0,
  }
}

export function saoPauloDate(date: Date) {
  return saoPauloParts(date).date
}

export function addDays(dateStr: string, days: number) {
  const [year, month, day] = dateStr.split("-").map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day))
  utc.setUTCDate(utc.getUTCDate() + days)
  return utc.toISOString().slice(0, 10)
}

export function zonedTimeToUtc(dateStr: string, minuteOfDay: number) {
  const hours = Math.floor(minuteOfDay / 60)
  const minutes = minuteOfDay % 60
  return new Date(`${dateStr}T${pad(hours)}:${pad(minutes)}:00${OFFSET}`)
}

export function weekdayOf(dateStr: string) {
  return saoPauloParts(zonedTimeToUtc(dateStr, 12 * 60)).weekday
}

export function formatMinute(minute: number) {
  return `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`
}

export function parseMinute(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

export function eachDate(from: string, to: string) {
  const dates: string[] = []
  let cursor = from
  while (cursor <= to) {
    dates.push(cursor)
    cursor = addDays(cursor, 1)
  }
  return dates
}

export function startOfMonthSP(now = new Date()) {
  const month = saoPauloDate(now).slice(0, 7)
  return zonedTimeToUtc(`${month}-01`, 0)
}

export function addMonthsSP(now: Date, months: number) {
  const [year, month] = saoPauloDate(now).split("-").map(Number)
  const target = new Date(Date.UTC(year, month - 1 + months, 1))
  return zonedTimeToUtc(target.toISOString().slice(0, 10), 0)
}

export function addDaysToDate(date: Date, days: number) {
  return zonedTimeToUtc(addDays(saoPauloDate(date), days), 12 * 60)
}
