import Link from "next/link"
import { Logo } from "@/components/logo"

export const metadata = { title: "Pagamento" }

export default function PaymentReturnPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-xl px-4 py-8">
      <Logo />
      <h1 className="mt-8 text-4xl">Recebemos o retorno do Mercado Pago</h1>
      <p className="mt-3 text-muted-foreground">A confirmação chega pelo webhook. Se o Pix ou o cartão foi aprovado, a sessão entra na agenda em instantes.</p>
      <Link href="/" className="mt-6 inline-flex h-12 items-center rounded-full bg-cta px-5 text-sm font-bold text-cta-foreground">Voltar ao início</Link>
    </main>
  )
}
