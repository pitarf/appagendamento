import Link from "next/link"
import { redirect } from "next/navigation"
import { PageHeader } from "@/components/blocks"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { prisma } from "@/lib/db"
import { requireProfessional } from "@/lib/session"
import { clearSessionCookie } from "@/lib/session"

export const metadata = { title: "Dados da conta" }

async function deleteAccount(formData: FormData) {
  "use server"
  const { session } = await requireProfessional()
  const confirm = String(formData.get("email") ?? "").trim().toLowerCase()
  const user = await prisma.user.findUnique({ where: { id: session.uid } })
  if (!user || confirm !== user.email) redirect("/conta?erro=1")
  await prisma.user.delete({ where: { id: user.id } })
  await clearSessionCookie()
  redirect("/?conta=apagada")
}

export default async function AccountDataPage({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { session } = await requireProfessional()
  const query = await searchParams
  const user = await prisma.user.findUnique({ where: { id: session.uid } })
  return (
    <div>
      <PageHeader kicker="LGPD" title="Dados da conta" description="Exporte o que a Liora guarda ou apague a conta. A exclusão não desfaz obrigações fiscais do Mercado Pago." />
      {query.erro ? <p className="mb-4 text-sm text-destructive">Digite o e-mail da conta para confirmar.</p> : null}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-2xl">Exportar</h2>
          <p className="mt-2 text-sm text-muted-foreground">Um JSON com perfil, clientes, sessões e cobranças. As anotações saem descriptografadas só para você.</p>
          <Link href="/api/conta/exportar" className="mt-4 inline-flex h-11 items-center rounded-full bg-primary px-4 font-bold text-primary-foreground">Baixar dados</Link>
        </section>
        <section className="rounded-3xl border border-border bg-card p-5">
          <h2 className="text-2xl">Apagar</h2>
          <p className="mt-2 text-sm text-muted-foreground">Remove {user?.email} e tudo ligado a este consultório.</p>
          <form action={deleteAccount} className="mt-4 space-y-3">
            <Input name="email" type="email" required placeholder="Digite seu e-mail" />
            <Button variant="destructive" type="submit">Apagar minha conta</Button>
          </form>
        </section>
      </div>
    </div>
  )
}
