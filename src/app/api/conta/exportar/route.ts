import { NextResponse } from "next/server"
import { decryptNote } from "@/lib/crypto"
import { prisma } from "@/lib/db"
import { getSession } from "@/lib/session"

export async function GET() {
  const session = await getSession()
  if (!session || session.role !== "PROFESSIONAL") return NextResponse.json({ error: "Não autorizado." }, { status: 401 })
  const professional = await prisma.professional.findUnique({
    where: { userId: session.uid },
    include: { user: true, clients: true, appointments: true, services: true, payments: true },
  })
  if (!professional) return NextResponse.json({ error: "Conta não encontrada." }, { status: 404 })
  const body = {
    ...professional,
    clients: professional.clients.map((client) => ({ ...client, privateNotes: decryptNote(client.privateNotes) })),
  }
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": "attachment; filename=liora-dados.json",
    },
  })
}
