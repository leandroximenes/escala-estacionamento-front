import type { Swap, SwapEvent } from '../api/client'
import { MONTH_NAMES, dayMonth, eventWhen } from './scheduleFormat'

/**
 * +5561999998888 → https://wa.me/5561999998888 (abre o app ou o WhatsApp Web).
 * Com `text`, a conversa já abre com a mensagem escrita; a pessoa pode editar antes de enviar.
 */
export function whatsappLink(number: string, text?: string): string {
  const url = `https://wa.me/${number.replace(/\D/g, '')}`
  return text ? `${url}?text=${encodeURIComponent(text)}` : url
}

/** Mensagem de cobrança de quem ainda não respondeu o formulário do mês. */
export const pendingReminder = (name: string, month: number, votingEndsOn: string) =>
  `Oi, ${name}! Falta você responder sua disponibilidade de ${MONTH_NAMES[month - 1]} no app da escala. ` +
  `A votação vai até ${dayMonth(votingEndsOn)}. 🙏`

/** Mensagem para quem ainda não entrou no app ou não finalizou o cadastro. */
export const signupReminder = (name: string, appUrl: string) =>
  `Oi, ${name}! Entre no app da escala do estacionamento com sua conta Google e finalize seu cadastro: ${appUrl} 🙏`

/** Conversa antes do pedido: pergunta se a pessoa topa. Sem `to`, ela só vai no meu lugar. */
export const swapProposal = (name: string, from: SwapEvent, to: SwapEvent | null) =>
  to
    ? `Oi, ${name}! Estou na escala do estacionamento em ${eventWhen(from)}, e você em ${eventWhen(to)}. Pode trocar comigo? 🙏`
    : `Oi, ${name}! Estou na escala do estacionamento em ${eventWhen(from)} e não vou poder ir. Você pode ir no meu lugar? 🙏`

/** Depois do pedido: avisa a pessoa de que falta o aceite dela no app. */
export const swapRequested = (swap: Swap, appUrl: string) =>
  `Oi, ${swap.target.name}! Pedi a troca no app da escala: ${swapSummary(swap)}. ` +
  `Entre no app para aceitar: ${appUrl} 🙏`

/** O admin cobra a resposta de quem recebeu o pedido. */
export const swapTargetReminder = (swap: Swap, appUrl: string) =>
  `Oi, ${swap.target.name}! ${swap.requester.name} pediu uma troca na escala do estacionamento: ${swapSummary(swap)}. ` +
  `Você pode aceitar ou recusar no app: ${appUrl} 🙏`

/** O admin fala com quem fez o pedido. */
export const swapRequesterMessage = (swap: Swap) =>
  `Oi, ${swap.requester.name}! Sobre a troca que você pediu a ${swap.target.name} na escala do estacionamento ` +
  `(${swapSummary(swap)}): vocês já combinaram?`

/** "Michel vai em domingo, 11/10 às 07:30, e Claudemir em domingo, 18/10 às 07:30" */
const swapSummary = ({ requester, target, fromEvent, toEvent }: Swap) =>
  toEvent
    ? `${target.name} vai em ${eventWhen(fromEvent)}, e ${requester.name} em ${eventWhen(toEvent)}`
    : `${target.name} vai no lugar de ${requester.name} em ${eventWhen(fromEvent)}`
