import Link from "next/link"
import { Logo } from "@/components/logo"

export const metadata = { title: "Política de privacidade" }

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Logo />
      <h1 className="mt-8 text-4xl">Política de privacidade</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>Coletamos nome, e-mail, telefone, agenda, pagamentos e, se o profissional escrever, anotações de sessão. As anotações são criptografadas no banco e não aparecem para o cliente.</p>
        <p>O agendamento público só segue com o consentimento do cliente. A base é a execução do serviço pedido e, para as anotações clínicas, o tratamento feito pelo próprio profissional, que é o controlador desses dados.</p>
        <p>Pagamentos passam pelo Mercado Pago. E-mails transacionais passam pelo Resend, quando a chave está configurada. Não vendemos lista de contatos.</p>
        <p>Você pode exportar ou apagar a conta em Dados da conta, dentro do consultório. A exclusão remove profissional, clientes, sessões e cobranças locais. Registros fiscais do Mercado Pago seguem a regra deles.</p>
        <p>Para falar sobre os seus dados, use o e-mail da conta administradora configurada no deploy.</p>
        <p><Link className="text-primary" href="/termos">Termos de uso</Link></p>
      </div>
    </main>
  )
}
