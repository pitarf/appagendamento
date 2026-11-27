import { sendTransactionalEmail } from "../email"

export type Notice = {
  channel: "EMAIL" | "WHATSAPP"
  to: string
  body: string
}

export type NoticeResult = { status: "sent" | "stubbed"; actionUrl?: string }

export interface Notifier {
  send(input: Notice): Promise<NoticeResult>
}

export function whatsAppLink(phone: string, text: string) {
  const digits = phone.replace(/\D/g, "")
  if (!digits) return undefined
  const full = digits.startsWith("55") ? digits : `55${digits}`
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`
}

class ResendNotifier implements Notifier {
  async send(input: Notice): Promise<NoticeResult> {
    if (input.channel === "WHATSAPP") {
      const actionUrl = whatsAppLink(input.to, input.body)
      if (process.env.WHATSAPP_API_URL && process.env.WHATSAPP_TOKEN) {
        const response = await fetch(process.env.WHATSAPP_API_URL, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ to: input.to, body: input.body }),
        })
        if (response.ok) return { status: "sent", actionUrl }
      }
      return { status: "stubbed", actionUrl }
    }
    const result = await sendTransactionalEmail({
      to: input.to,
      subject: "Liora",
      text: input.body,
    })
    return { status: result.status === "sent" ? "sent" : "stubbed" }
  }
}

export function getNotifier(): Notifier {
  return new ResendNotifier()
}
