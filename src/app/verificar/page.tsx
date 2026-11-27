import { createHash } from "node:crypto"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/db"

export const metadata = { title: "Confirmar e-mail" }

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? ""
  const tokenHash = createHash("sha256").update(token).digest("hex")
  const row = token ? await prisma.authToken.findUnique({ where: { tokenHash } }) : null
  if (!row || row.purpose !== "VERIFY" || row.usedAt || row.expiresAt < new Date()) {
    return <main className="mx-auto max-w-lg px-4 py-16"><h1 className="text-4xl">Link inválido</h1><p className="mt-3 text-muted-foreground">Peça um novo e-mail de confirmação ao entrar de novo.</p></main>
  }
  await prisma.user.update({ where: { id: row.userId }, data: { emailVerifiedAt: new Date() } })
  await prisma.authToken.update({ where: { id: row.id }, data: { usedAt: new Date() } })
  redirect("/comecar?verificado=1")
}
