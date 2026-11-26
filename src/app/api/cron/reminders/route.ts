import { NextResponse } from "next/server"
import { prisma } from "@/lib/db"
import { dispatchDueReminders } from "@/lib/reminders"

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 })
  }
  const processed = await dispatchDueReminders(prisma)
  return NextResponse.json({ processed })
}
