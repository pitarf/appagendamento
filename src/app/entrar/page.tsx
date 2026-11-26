import Link from "next/link"
import { DemoLogin, LoginForm } from "@/components/auth-forms"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { prisma } from "@/lib/db"
import { isDemoMode } from "@/lib/demo"
import { planById } from "@/lib/plans"

export const metadata = { title: "Entrar" }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const query = await searchParams
  const demo = isDemoMode()
    ? await prisma.user.findMany({
        where: { isDemo: true },
        include: { professional: true },
        orderBy: { name: "asc" },
      })
    : []
  const users = demo
    .map((user) => ({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      detail: user.professional ? `${user.professional.professionLabel} · plano ${planById(user.professional.plan).name}` : "Cliente final",
    }))
    .sort((a, b) => (a.role === b.role ? a.name.localeCompare(b.name, "pt-BR") : a.role === "PROFESSIONAL" ? -1 : 1))

  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-[#ff4d4d] px-12 py-10 text-[#111111] lg:flex">
        <Logo light />
        <div>
          <h1 className="max-w-md font-serif text-5xl leading-tight">A hora de quem chega até você, organizada.</h1>
          <p className="mt-4 max-w-sm text-[#111111]/75">Nutrição, psicologia e treino. Agenda, clientes e Pix com split.</p>
        </div>
        <p className="text-sm font-semibold text-[#111111]/70">O tema claro é o padrão. O escuro fica a um toque.</p>
      </section>
      <section className="flex flex-col px-5 py-8">
        <div className="flex items-center justify-between">
          <Logo className="lg:invisible" />
          <ThemeToggle />
        </div>
        <div className="mx-auto w-full max-w-md flex-1 py-8">
          <h2 className="font-serif text-4xl">Entrar</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Ainda não tem consultório? <Link href="/cadastro" className="text-primary">Criar conta</Link>
          </p>
          <div className="mt-6">
            <LoginForm next={query.next} />
          </div>
          {demo.length > 0 ? <DemoLogin users={users} /> : null}
        </div>
      </section>
    </div>
  )
}
