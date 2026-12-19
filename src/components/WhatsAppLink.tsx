import { whatsappLink } from './whatsapp'

type Props = { number: string; text: string; label: string }

/** Botão só com o ícone, que abre a conversa com a mensagem pronta. Estilos em AdminPage.css (icon-button). */
function WhatsAppLink({ number, text, label }: Props) {
  return (
    <a
      className="icon-button icon-button-whatsapp"
      href={whatsappLink(number, text)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={label}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 20l1.3-3.9A8 8 0 1 1 8 18.8L4 20z" />
        <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2L9 9.5z" />
      </svg>
    </a>
  )
}

export default WhatsAppLink
