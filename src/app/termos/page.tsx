import Link from "next/link"
import { Logo } from "@/components/logo"

export const metadata = { title: "Termos de uso" }

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <Logo />
      <h1 className="mt-8 text-4xl">Termos de uso</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
        <p>A Liora é uma ferramenta de agenda e cobrança para profissionais autônomos de saúde e bem-estar. Quem cria a conta é o responsável pelos dados dos próprios clientes.</p>
        <p>O teste dura 14 dias. Depois disso, a assinatura escolhida é cobrada pelo Mercado Pago, em Pix ou cartão, mensal ou anual. Cancelar mantém o acesso até o fim do período já pago. Sem pagamento, a agenda para de aceitar horários novos e os dados permanecem.</p>
        <p>O cliente final paga a sessão ou o pacote. A taxa da plataforma é separada e o restante segue para a carteira do profissional, quando ela estiver configurada.</p>
        <p>É proibido usar a plataforma para conteúdo ilegal. Podemos suspender uma conta que abuse do sistema ou da privacidade de terceiros.</p>
        <p>Estes termos são a versão operacional do produto. Vale revisar com o jurídico antes de uma campanha grande.</p>
        <p><Link className="text-primary" href="/privacidade">Política de privacidade</Link></p>
      </div>
    </main>
  )
}
