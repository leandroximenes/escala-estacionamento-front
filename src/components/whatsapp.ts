import { MONTH_NAMES, dayMonth } from './scheduleFormat'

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
