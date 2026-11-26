export type Notice = {
  channel: "EMAIL" | "WHATSAPP"
  to: string
  body: string
}

export interface Notifier {
  send(input: Notice): Promise<{ status: "sent" | "stubbed" }>
}

class StubNotifier implements Notifier {
  async send() {
    return { status: "stubbed" as const }
  }
}

/**
 * Ponto único de envio. O stub não chama WhatsApp nem e-mail.
 * Para plugar um provedor, implemente Notifier e escolha em NOTIFIER_PROVIDER.
 * Variáveis previstas: EMAIL_API_KEY, EMAIL_FROM, WHATSAPP_API_KEY, WHATSAPP_FROM.
 */
export function getNotifier(): Notifier {
  return new StubNotifier()
}
