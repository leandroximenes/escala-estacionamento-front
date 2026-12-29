// cores-livres: LOOSE_COLORS é a lista para experimentar no Guia de estilo
//
// Nome e mensagem de cada tema. As cores ficam em src/styles/tokens.css, e a API
// só aceita os temas da lista dela (backend/internal/httpapi/theme.go).

export type ThemeKey = 'default' | 'christmas' | 'new-year' | 'easter'

/** title e message: o aviso de que o app vai mudar para este tema. */
export type Theme = { key: ThemeKey; name: string; title: string; message: string }

export const THEMES: Theme[] = [
  {
    key: 'default',
    name: 'Padrão',
    title: 'De volta às nossas cores 💙',
    message: 'O app voltou às cores de sempre. É bom ter você aqui, servindo com a gente.',
  },
  {
    key: 'christmas',
    name: 'Natal',
    title: 'Feliz Natal! 🎄',
    message:
      'O app se vestiu de Natal para celebrar com você o nascimento de Jesus. Que a alegria desta data encha a sua casa e o seu serviço.',
  },
  {
    key: 'new-year',
    name: 'Ano novo',
    title: 'Feliz ano novo! ✨',
    message:
      'Um novo ano começa, e o app entrou no clima. Que Deus abençoe cada dia seu e cada domingo em que vamos servir juntos.',
  },
  {
    key: 'easter',
    name: 'Páscoa',
    title: 'Feliz Páscoa! 🕊️',
    message:
      'Ele vive! O app mudou de cor para celebrar a ressurreição com você. Que essa esperança renove o seu coração.',
  },
]

export const findTheme = (key: string | null) => THEMES.find((t) => t.key === key)

/** Para experimentar como primary ou secondary. Todas se leem sobre branco e sobre o fundo dos temas. */
export const LOOSE_COLORS = [
  { name: 'Azul', value: '#0b3d91' },
  { name: 'Verde', value: '#166534' },
  { name: 'Vinho', value: '#9f1239' },
  { name: 'Roxo', value: '#6b21a8' },
  { name: 'Terracota', value: '#9a3412' },
  { name: 'Petróleo', value: '#0f766e' },
  { name: 'Dourado', value: '#8a5a00' },
  { name: 'Grafite', value: '#334155' },
]
