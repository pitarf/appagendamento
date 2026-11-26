export const PLANS = {
  START: { id: "START", name: "Start", maxClients: 10, priceCents: 4900, description: "Para quem está abrindo a agenda." },
  MEDIO: { id: "MEDIO", name: "Médio", maxClients: 30, priceCents: 9900, description: "Para o consultório que já tem ritmo." },
  PRO: { id: "PRO", name: "Pro", maxClients: 100, priceCents: 17900, description: "Para quem atende a semana inteira." },
  BUSINESS: { id: "BUSINESS", name: "Business", maxClients: 1000, priceCents: 39900, description: "Para estúdios e equipes." },
} as const

export type PlanId = keyof typeof PLANS

export function isPlanId(value: string): value is PlanId {
  return value in PLANS
}

export function planById(value: string) {
  if (!isPlanId(value)) return PLANS.START
  return PLANS[value]
}

export function planLimit(value: string) {
  return planById(value).maxClients
}
