import Link from "next/link"
import { Logo } from "@/components/logo"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { prisma } from "@/lib/db"
import { formatBRL } from "@/lib/format"
import { PLANS } from "@/lib/plans"
import { getSession } from "@/lib/session"

export default async function HomePage() {
  const session = await getSession()
  const professionals = await prisma.professional.findMany({ include: { user: true }, orderBy: { createdAt: "asc" } })
  const destination = session?.role === "CLIENT" ? "/minha-conta" : "/painel"

  return (
    <div>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {session ? (
            <Button asChild>
              <Link href={destination}>Abrir minha área</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/entrar">Entrar</Link>
              </Button>
              <Button asChild>
                <Link href="/cadastro">Criar conta</Link>
              </Button>
            </>
          )}
        </div>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-4 pb-16 pt-8 md:grid-cols-[1.2fr_0.8fr] md:pt-16">
          <div className="enter">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">Agenda para quem cuida</p>
            <h1 className="mt-3 max-w-xl font-serif text-5xl leading-[1.05] tracking-tight md:text-6xl">O horário marcado uma vez. O Pix no seu nome.</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground">
              Liora é o consultório de nutricionistas, psicólogos e personal trainers. O cliente escolhe um horário livre, paga por Pix e você vê quem está em dia — sem reserva duplicada.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/entrar">Entrar na demonstração</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/p/marina-alves">Ver a página da Marina</Link>
              </Button>
            </div>
          </div>
          <aside className="rounded-3xl border border-border bg-card p-6">
            <p className="text-sm text-muted-foreground">Três consultórios de exemplo, prontos para clicar.</p>
            <ul className="mt-4 space-y-3">
              {professionals.map((professional) => (
                <li key={professional.id}>
                  <Link href={`/p/${professional.slug}`} className="hover-lift flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3 hover:bg-accent">
                    <span>
                      <span className="block font-medium">{professional.user.name}</span>
                      <span className="block text-sm text-muted-foreground">{professional.professionLabel} · {professional.city}</span>
                    </span>
                    <span className="text-sm">{formatBRL(professional.sessionPriceCents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </section>

        <section className="border-y border-border bg-card/60">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-14 md:grid-cols-3">
            {[
              ["1", "Publique a grade", "Dias, horários e folgas. A duração da sessão recorta os horários sozinha."],
              ["2", "Mande o link", "A página pública mostra o que está livre e o que já foi ocupado, sem o nome de ninguém."],
              ["3", "Receba com split", "O Pix passa pela plataforma. A taxa fica aqui e o restante vai para a conta do profissional."],
            ].map(([step, title, body]) => (
              <article key={step}>
                <p className="font-serif text-3xl text-primary">{step}</p>
                <h2 className="mt-2 font-serif text-2xl">{title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="font-serif text-4xl">Anotação de sessão não é dado público.</h2>
          <p className="mt-3 max-w-2xl text-muted-foreground">
            O que você escreve na ficha fica só na sua conta. Não vai para o link de agendamento, nem para a área do cliente, nem para o comprovante do Pix. Feito com psicólogos em mente, útil para todo mundo.
          </p>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-16 md:grid-cols-4">
          {Object.values(PLANS).map((plan) => (
            <article key={plan.id} className="rounded-2xl border border-border bg-card p-5">
              <h3 className="font-serif text-2xl">{plan.name}</h3>
              <p className="mt-2 font-serif text-3xl">{formatBRL(plan.priceCents)}<span className="text-base text-muted-foreground">/mês</span></p>
              <p className="mt-2 text-sm text-muted-foreground">Até {plan.maxClients} clientes. {plan.description}</p>
            </article>
          ))}
        </section>
      </main>
    </div>
  )
}
