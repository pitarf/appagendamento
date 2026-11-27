import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import QRCode from "qrcode"
import { Logo } from "@/components/logo"
import { CopyButton } from "@/components/copy-button"
import { PayButton } from "@/components/pro-forms"
import { ThemeToggle } from "@/components/theme-toggle"
import { Badge } from "@/components/ui/badge"
import { prisma } from "@/lib/db"
import { formatBRL, formatDateTime } from "@/lib/format"
import { paymentStatusLabel } from "@/lib/labels"
import { platformFeePercent } from "@/lib/money"

export const metadata = { title: "Pagamento Pix" }

export default async function PaymentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const payment = await prisma.payment.findUnique({
    where: { id },
    include: {
      appointment: { include: { professional: { include: { user: true } } } },
      client: { select: { name: true } },
    },
  })
  if (!payment) notFound()
  const qr = payment.pixCopyPaste
    ? await QRCode.toDataURL(payment.pixCopyPaste, { margin: 1, width: 320, color: { dark: "#1c1714", light: "#ffffff" } })
    : null
  const paid = payment.status === "PAID"
  const professional = payment.appointment?.professional

  return (
    <div>
      <header className="mx-auto flex h-16 max-w-xl items-center justify-between px-4">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="mx-auto max-w-xl px-4 pb-16">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-warm">Sandbox · este Pix não movimenta dinheiro</p>
        <h1 className="mt-2 font-serif text-4xl">{paid ? "Pagamento confirmado" : "Pagar com Pix"}</h1>
        <p className="mt-2 text-muted-foreground">
          {payment.client?.name ? `${payment.client.name} · ` : ""}
          {professional ? `${professional.user.name}` : "Liora"}
          {payment.appointment ? ` · ${formatDateTime(payment.appointment.startsAt)}` : ""}
        </p>
        <p className="mt-6 font-serif text-5xl">{formatBRL(payment.amountCents)}</p>
        <p className="mt-2 text-sm text-muted-foreground">
          Taxa da plataforma ({platformFeePercent()}%): {formatBRL(payment.feeCents)}. O profissional recebe {formatBRL(payment.netCents)}.
        </p>
        <div className="mt-4">
          <Badge tone={paid ? "ok" : "warn"}>{paymentStatusLabel(payment.status)}</Badge>
        </div>
        {!paid && payment.provider === "mock" && !qr ? <div className="mt-6"><PayButton paymentId={payment.id} /></div> : null}
        {!paid && qr ? (
          <div className="mt-6 rounded-3xl border border-border bg-card p-5">
            <div className="mx-auto w-fit rounded-2xl bg-white p-3">
              <Image src={qr} alt="QR Code Pix de sandbox" width={280} height={280} unoptimized />
            </div>
            <p className="mt-4 break-all text-xs text-muted-foreground">{payment.pixCopyPaste}</p>
            <div className="mt-4">
              <CopyButton value={payment.pixCopyPaste ?? ""} label="Copiar código Pix" />
            </div>
            {payment.provider === "mock" ? (
              <div className="mt-4">
                <PayButton paymentId={payment.id} />
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">Aguardando a confirmação do Asaas pelo webhook.</p>
            )}
          </div>
        ) : null}
        {paid ? (
          <div className="mt-6 rounded-3xl border border-border bg-card p-5">
            <p>A sessão entrou na agenda como confirmada. O profissional já vê o valor no painel.</p>
            {payment.appointment ? (
              <Link href={`/consulta/${payment.appointment.manageToken}`} className="mt-4 inline-block text-primary">
                Ver ou remarcar a sessão
              </Link>
            ) : null}
          </div>
        ) : null}
        {professional ? (
          <Link href={`/p/${professional.slug}`} className="mt-6 inline-block text-sm text-muted-foreground">
            Voltar para a agenda de {professional.user.name}
          </Link>
        ) : null}
      </main>
    </div>
  )
}
