import { prisma } from "./db"

export async function consumeLimit(key: string, limit: number, windowMs: number) {
  const now = new Date()
  const resetAt = new Date(now.getTime() + windowMs)
  const current = await prisma.rateLimit.findUnique({ where: { key } })
  if (!current || current.resetAt <= now) {
    await prisma.rateLimit.upsert({
      where: { key },
      create: { key, count: 1, resetAt },
      update: { count: 1, resetAt },
    })
    return { ok: true as const, remaining: limit - 1 }
  }
  if (current.count >= limit) return { ok: false as const, remaining: 0 }
  const next = await prisma.rateLimit.update({ where: { key }, data: { count: { increment: 1 } } })
  return { ok: true as const, remaining: Math.max(0, limit - next.count) }
}

export async function clientIp() {
  const { headers } = await import("next/headers")
  const list = await headers()
  const forwarded = list.get("x-forwarded-for")?.split(",")[0]?.trim()
  return forwarded || list.get("x-real-ip") || "local"
}
