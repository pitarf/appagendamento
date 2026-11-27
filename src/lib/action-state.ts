import { BillingBlockedError, PayoutNotConnectedError, PlanLimitError, SlotTakenError, SlotUnavailableError } from "./errors"

export type ActionState = { error?: string; ok?: string }

export function actionError(error: unknown): ActionState {
  if (error instanceof SlotTakenError) {
    return { error: "Esse horário acabou de ser reservado. Escolha outro." }
  }
  if (error instanceof SlotUnavailableError) {
    return { error: "Esse horário não está disponível." }
  }
  if (error instanceof PayoutNotConnectedError) {
    return { error: "Conecte o Mercado Pago em Configurações para receber de clientes." }
  }
  if (error instanceof BillingBlockedError) {
    return { error: "A assinatura está vencida. Regularize em Faturamento para voltar a receber horários. Seus dados continuam salvos." }
  }
  if (error instanceof PlanLimitError) {
    return { error: `O plano permite até ${error.limit} clientes e esse limite já foi atingido.` }
  }
  if (error instanceof Error && /[áàâãéêíóôõúç]/i.test(error.message)) {
    return { error: error.message }
  }
  return { error: "Não foi possível concluir. Tente de novo." }
}
