export const PROFESSIONS = [
  { id: "NUTRITIONIST", label: "Nutricionista" },
  { id: "PSYCHOLOGIST", label: "Psicólogo" },
  { id: "TRAINER", label: "Personal trainer" },
] as const

export const WEEKDAYS = [
  { id: 1, short: "Seg", long: "Segunda" },
  { id: 2, short: "Ter", long: "Terça" },
  { id: 3, short: "Qua", long: "Quarta" },
  { id: 4, short: "Qui", long: "Quinta" },
  { id: 5, short: "Sex", long: "Sexta" },
  { id: 6, short: "Sáb", long: "Sábado" },
  { id: 0, short: "Dom", long: "Domingo" },
]

export function appointmentStatusLabel(status: string) {
  switch (status) {
    case "PENDING_PAYMENT":
      return "Aguardando Pix"
    case "CONFIRMED":
      return "Confirmada"
    case "CANCELLED":
      return "Cancelada"
    case "COMPLETED":
      return "Concluída"
    default:
      return status
  }
}

export function paymentStatusLabel(status: string) {
  switch (status) {
    case "PENDING":
      return "Aguardando"
    case "PAID":
      return "Pago"
    case "CANCELED":
      return "Cancelado"
    case "EXPIRED":
      return "Expirado"
    default:
      return status
  }
}

export function reminderStatusLabel(status: string) {
  switch (status) {
    case "SCHEDULED":
      return "Agendado"
    case "STUBBED":
      return "Simulado"
    case "SENT":
      return "Enviado"
    case "FAILED":
      return "Falhou"
    case "CANCELED":
      return "Cancelado"
    default:
      return status
  }
}

export function channelLabel(channel: string) {
  return channel === "WHATSAPP" ? "WhatsApp" : "E-mail"
}
