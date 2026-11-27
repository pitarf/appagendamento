import Link from "next/link"
import { Analytics } from "@/components/analytics"
import { Logo } from "@/components/logo"
import { PricingTable } from "@/components/pricing-table"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import { planCatalog } from "@/lib/billing"
import { prisma } from "@/lib/db"

export const metadata = {
  title: "Liora — agenda, Pix e clientes para quem cuida",
  description: "Agenda online para nutricionistas, psicólogos e personal trainers. O cliente marca pelo seu link, paga no Pix e o dinheiro cai na sua conta. Teste grátis por 14 dias.",
  openGraph: {
    title: "Liora — agenda, Pix e clientes para quem cuida",
    description: "Link público, horários sem choque e Pix com split. Feito para nutricionistas, psicólogos e personal trainers.",
    locale: "pt_BR",
    type: "website",
  },
}

const pains = [
  ["Horário duplicado", "Dois clientes no mesmo horário porque a agenda era uma planilha."],
  ["Cobrança no escuro", "Você manda a chave Pix no WhatsApp e não sabe quem pagou."],
  ["Anotação vazando", "Observação de sessão misturada com mensagem que o cliente lê."],
]

const benefits = [
  ["Link só seu", "Uma página com a sua cara. O cliente vê o que está livre e marca sozinho."],
  ["Trava de verdade", "O horário ocupado sai para todo mundo, com trava no banco, não só na tela."],
  ["Pix com split", "A Liora fica com 1%. O restante cai na conta do profissional."],
  ["Privacidade", "Anotações de sessão criptografadas. O cliente não vê, nem no link nem no comprovante."],
]

const steps = [
  ["1", "Abra sua conta", "14 dias grátis. Sem cartão na largada."],
  ["2", "Publique a grade", "Serviços, horários e a política de cancelamento."],
  ["3", "Mande o link", "O cliente escolhe, aceita os termos e paga no Pix."],
]

const faqs = [
  ["Preciso de CNPJ?", "Não para começar. A conta é sua. Na hora de receber de verdade, você conecta o Mercado Pago no seu nome."],
  ["O teste cobra sozinho?", "Não. Nos 14 dias a agenda funciona. Se você não assinar, ela pausa e os dados ficam salvos."],
  ["Serve para psicologia?", "Sim. A anotação privada fica criptografada e não aparece para o cliente."],
  ["E se dois clientes marcarem juntos?", "Só um horário entra. A segunda tentativa recebe o aviso para escolher outro."],
  ["Posso cancelar a assinatura?", "Sim, quando quiser. O período já pago continua até o fim."],
  ["Qual é a taxa de cada sessão?", "1% do valor pago pelo cliente. O restante cai na conta do Mercado Pago do profissional."],
]

export default async function HomePage() {
  const plans = await planCatalog(prisma)
  return (
    <div>
      <Analytics />
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <Button asChild variant="ghost">
            <Link href="/entrar">Entrar</Link>
          </Button>
          <Button asChild>
            <Link href="/cadastro">Teste grátis</Link>
          </Button>
        </div>
      </header>
      <main>
        <section className="enter mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 md:grid-cols-[1.15fr_0.85fr] md:pt-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Para nutricionistas, psicólogos e personal trainers</p>
            <h1 className="mt-3 max-w-xl text-5xl leading-[1.05] md:text-6xl">Sua agenda cheia. O Pix no seu nome.</h1>
            <p className="mt-5 max-w-xl text-lg text-muted-foreground">O cliente marca um horário livre, paga na hora e você acompanha quem está em dia. Sem reserva duplicada e sem anotação de sessão no lugar errado.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link href="/cadastro">Começar teste de 14 dias</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="#precos">Ver preços</Link>
              </Button>
            </div>
            <p className="mt-3 text-sm text-muted-foreground">Sem cartão para criar a conta. Cancele quando quiser.</p>
          </div>
          <aside className="rounded-3xl border border-border bg-card p-6">
            <p className="text-sm font-bold">O que muda na segunda-feira</p>
            <ul className="mt-4 space-y-3 text-sm">
              {["O link no Instagram substitui o ‘qual horário você pode?’.", "O horário ocupado some para o próximo cliente.", "O Pix confirma a sessão sem você conferir o extrato.", "A ficha do paciente continua só com você."].map((item) => (
                <li key={item} className="rounded-2xl bg-secondary px-4 py-3">{item}</li>
              ))}
            </ul>
          </aside>
        </section>

        <section className="border-y border-border bg-card/70">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
            {pains.map(([title, body]) => (
              <article key={title}>
                <h2 className="text-2xl">{title}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-4 px-4 py-14 md:grid-cols-2">
          {benefits.map(([title, body]) => (
            <article key={title} className="rounded-3xl border border-border bg-card p-5">
              <h2 className="text-2xl">{title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </article>
          ))}
        </section>

        <section className="mx-auto grid max-w-6xl gap-8 px-4 pb-14 md:grid-cols-3">
          {steps.map(([step, title, body]) => (
            <article key={step}>
              <p className="text-3xl text-primary">{step}</p>
              <h2 className="mt-2 text-2xl">{title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{body}</p>
            </article>
          ))}
        </section>

        <section id="precos" className="mx-auto max-w-6xl scroll-mt-24 px-4 pb-16">
          <h2 className="text-4xl">Preços que cabem numa sessão</h2>
          <p className="mt-2 max-w-2xl text-muted-foreground">O plano Médio custa menos do que uma consulta. O anual sai 20% mais barato.</p>
          <div className="mt-6">
            <PricingTable plans={plans} />
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 pb-16">
          <h2 className="text-4xl">Perguntas frequentes</h2>
          <div className="mt-6 space-y-3">
            {faqs.map(([question, answer]) => (
              <details key={question} className="rounded-2xl border border-border bg-card px-4 py-3">
                <summary className="cursor-pointer font-bold">{question}</summary>
                <p className="mt-2 text-sm text-muted-foreground">{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-20">
          <div className="rounded-3xl bg-primary px-6 py-10 text-primary-foreground md:px-10">
            <h2 className="text-4xl text-balance">Abra a agenda hoje. Os 14 dias são seus.</h2>
            <p className="mt-3 max-w-xl">Se não fizer sentido, você não assina. Os clientes e as sessões continuam guardados.</p>
            <Button asChild size="lg" variant="secondary" className="mt-6">
              <Link href="/cadastro">Criar minha conta grátis</Link>
            </Button>
          </div>
        </section>
      </main>
      <footer className="border-t border-border px-4 py-8 text-sm text-muted-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <Logo />
          <div className="flex gap-4">
            <Link href="/termos">Termos</Link>
            <Link href="/privacidade">Privacidade</Link>
            <Link href="/entrar">Entrar</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
