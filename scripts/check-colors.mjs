// Confere as cores do app (roda no `npm run lint`):
// 1. cor escrita direto só pode existir em src/styles/tokens.css. Exceção: linha
//    com o comentário `cor-livre`, ou arquivo com `cores-livres` no começo;
// 2. em todo tema, primary, secondary e neutral se leem sobre branco e sobre o fundo,
//    e a secondary, também sobre o fundo do botão secundário (--secondary-fill).
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const TOKENS = join('src', 'styles', 'tokens.css')
const MIN_CONTRAST = 4.5
const COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b|\b(?:rgb|hsl)a?\(/i
const errors = []

const files = readdirSync('src', { recursive: true }).filter((f) => /\.(css|tsx?)$/.test(f))
for (const file of files.map((f) => join('src', f)).filter((f) => f !== TOKENS)) {
  const text = readFileSync(file, 'utf8')
  if (text.slice(0, 500).includes('cores-livres')) continue
  text.split('\n').forEach((line, i) => {
    const color = COLOR.exec(line)
    if (color && !line.includes('cor-livre')) {
      errors.push(`${file}:${i + 1}: cor direta "${color[0]}"; use uma variável de ${TOKENS}`)
    }
  })
}

/** Contraste da WCAG entre duas cores #rrggbb. */
function contrast(a, b) {
  const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

/** A cor misturada com branco, como o color-mix do CSS. */
function tint(hex, percent) {
  const mix = (i) => Math.round(255 - (255 - parseInt(hex.slice(i, i + 2), 16)) * (percent / 100))
  return '#' + [1, 3, 5].map((i) => mix(i).toString(16).padStart(2, '0')).join('')
}

const tokens = readFileSync(TOKENS, 'utf8')
const fill = Number(/--secondary-fill: color-mix\(in srgb, var\(--secondary\) (\d+)%, white\)/.exec(tokens)?.[1])
if (!fill) errors.push(`${TOKENS}: --secondary-fill fora do formato esperado; ajuste a conferência de contraste`)

let themes = 0
for (const [, theme, body] of tokens.matchAll(/\[data-theme='([\w-]+)'\] \{([^}]*)\}/g)) {
  themes++
  const value = (name) => new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(body)?.[1]
  for (const name of ['primary', 'secondary', 'neutral', 'bg']) {
    if (!value(name)) errors.push(`tema "${theme}": falta --${name} no formato #rrggbb`)
  }
  for (const name of ['primary', 'secondary', 'neutral']) {
    const backs = [['branco', '#ffffff'], ['o fundo do tema', value('bg')]]
    if (name === 'secondary' && fill && value(name)) backs.push(['o fundo do botão secundário', tint(value(name), fill)])
    for (const [where, back] of backs) {
      if (!value(name) || !back) continue
      const ratio = contrast(value(name), back)
      if (ratio < MIN_CONTRAST) {
        errors.push(`tema "${theme}": --${name} tem contraste ${ratio.toFixed(1)} sobre ${where}; o mínimo é ${MIN_CONTRAST}`)
      }
    }
  }
}
if (themes === 0) errors.push(`nenhum tema em ${TOKENS}`)

if (errors.length > 0) {
  console.error(errors.join('\n'))
  process.exit(1)
}
console.log(`Cores: ok (${themes} ${themes === 1 ? 'tema' : 'temas'})`)
