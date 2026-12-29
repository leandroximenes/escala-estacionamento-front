import { useCallback, useState, type CSSProperties } from 'react'
import ConfirmDialog from '../components/ConfirmDialog'
import Logo from '../components/Logo'
import PageHeader from '../components/PageHeader'
import RadioOptions from '../components/RadioOptions'
import Switch from '../components/Switch'
import Toast from '../components/Toast'
import { useTheme } from '../theme/ThemeContext'
import { findTheme, LOOSE_COLORS, THEMES, type ThemeKey } from '../theme/themes'
import './AvailabilityPage.css'
import './MonthsPage.css'
import './StyleGuidePage.css'
import './SwapPage.css'

const ROLES = [
  { token: 'primary', name: 'Primary', use: 'Botão principal, títulos, links e item marcado.' },
  { token: 'secondary', name: 'Secondary', use: 'Botão secundário, selos e destaques.' },
  { token: 'neutral', name: 'Neutro', use: 'Textos de apoio, bordas e fundos discretos.' },
  { token: 'bg', name: 'Fundo', use: 'Atrás de tudo.' },
]

/** O que os exemplos mostram: um tema e, só para experimentar, cores soltas por cima dele. */
type Preview = { theme: ThemeKey; primary?: string; secondary?: string }

/** /guia-de-estilo (só admin): temas, papel das cores e componentes. Só "Aplicar para todos" grava. */
function StyleGuidePage() {
  const { current, applyForAll } = useTheme()
  const [preview, setPreview] = useState<Preview>({ theme: current })
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const closeNotice = useCallback(() => setNotice(null), [])

  const theme = findTheme(preview.theme) ?? THEMES[0]
  const loose = Boolean(preview.primary ?? preview.secondary)
  const inUse = !loose && preview.theme === current

  async function apply() {
    setConfirming(false)
    setBusy(true)
    try {
      await applyForAll(theme.key)
      setNotice({ kind: 'ok', text: `Tema ${theme.name} aplicado para todos.` })
    } catch {
      setNotice({ kind: 'error', text: 'Não foi possível aplicar o tema. Tente de novo.' })
    }
    setBusy(false)
  }

  return (
    <main className="sched">
      <PageHeader title="Guia de estilo" backTo="/" />

      <section className="sched-card" aria-labelledby="guide-themes">
        <h2 id="guide-themes" className="guide-title">
          Temas
        </h2>
        <div role="radiogroup" aria-labelledby="guide-themes" className="guide-themes">
          {THEMES.map((t) => (
            <label key={t.key} className="guide-theme">
              <input
                type="radio"
                name="guide-theme"
                checked={!loose && preview.theme === t.key}
                onChange={() => setPreview({ theme: t.key })}
              />
              <span className="guide-theme-name">{t.name}</span>
              {t.key === current && <span className="sched-badge">Em uso</span>}
              {/* data-theme: cada linha com as cores do próprio tema */}
              <span className="guide-swatches" data-theme={t.key} aria-hidden="true">
                {ROLES.map((r) => (
                  <span key={r.token} className="guide-swatch" style={{ background: `var(--${r.token})` }} />
                ))}
              </span>
            </label>
          ))}
        </div>
      </section>

      <details className="sched-card guide-loose">
        <summary>Experimentar cores soltas</summary>
        <p className="sched-muted">Só para ver nos exemplos: para todos, vale um dos temas prontos.</p>
        <ColorPicker label="Primary" value={preview.primary} onPick={(primary) => setPreview((p) => ({ ...p, primary }))} />
        <ColorPicker label="Secondary" value={preview.secondary} onPick={(secondary) => setPreview((p) => ({ ...p, secondary }))} />
      </details>

      <section
        className="guide-examples"
        aria-label="Exemplos"
        data-theme={preview.theme}
        style={
          {
            ...(preview.primary && { '--primary': preview.primary }),
            ...(preview.secondary && { '--secondary': preview.secondary }),
          } as CSSProperties
        }
      >
        <Examples />
      </section>

      <section className="sched-card" aria-labelledby="guide-roles">
        <h2 id="guide-roles" className="guide-title">
          Onde usar cada cor
        </h2>
        <dl className="guide-roles">
          {ROLES.map((r) => (
            <div key={r.token}>
              <dt>
                <span className="guide-swatch" style={{ background: `var(--${r.token})` }} aria-hidden="true" />
                {r.name}
              </dt>
              <dd>{r.use}</dd>
            </div>
          ))}
        </dl>
        <p className="sched-muted">
          Verde de sucesso, laranja de aviso e vermelho de erro são iguais em todos os temas. A cor nunca vai sozinha:
          sempre com um texto ou um ícone.
        </p>
      </section>

      <div className="guide-apply">
        <p className="sched-muted" role="status">
          {loose
            ? 'Cores soltas servem só para experimentar. Escolha um tema para aplicar.'
            : inUse
              ? `${theme.name} é o tema em uso.`
              : `Você está vendo o tema ${theme.name}.`}
        </p>
        <button type="button" className="button-primary" disabled={busy || loose || inUse} onClick={() => setConfirming(true)}>
          {busy ? 'Aplicando…' : 'Aplicar para todos'}
        </button>
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Aplicar o tema ${theme.name} para todos?`}
        message={[
          'Ao abrir o app, cada pessoa vai ler esta mensagem, e as cores mudam quando ela tocar em OK:',
          `“${theme.title} ${theme.message}”`,
        ]}
        confirmLabel="Aplicar"
        onConfirm={() => void apply()}
        onCancel={() => setConfirming(false)}
      />
      {notice && (
        <Toast kind={notice.kind} text={notice.text} onClose={closeNotice} autoCloseMs={notice.kind === 'ok' ? 4000 : undefined} />
      )}
    </main>
  )
}

function ColorPicker({ label, value, onPick }: { label: string; value?: string; onPick: (value: string) => void }) {
  return (
    <fieldset className="guide-colors">
      <legend>{label}</legend>
      {LOOSE_COLORS.map((c) => (
        <label key={c.value}>
          <input type="radio" name={`guide-${label}`} checked={value === c.value} onChange={() => onPick(c.value)} />
          <span className="guide-swatch" style={{ background: c.value }} aria-hidden="true" />
          {c.name}
        </label>
      ))}
    </fieldset>
  )
}

/** Os componentes e as classes das telas, e não cópias: mudou lá, muda aqui. Nada grava. */
function Examples() {
  const [on, setOn] = useState(true)
  const [checked, setChecked] = useState(true)
  const [answer, setAnswer] = useState<'yes' | 'no'>('yes')
  const [text, setText] = useState('')
  const [closed, setClosed] = useState<string[]>([])

  return (
    <>
      <div className="guide-logo">
        <Logo className="guide-logo-image" size={112} label="Alicerce Estacionamento" />
        <div>
          <h2 className="sched-title">Título da tela</h2>
          <p className="sched-muted">Texto de apoio</p>
        </div>
      </div>

      <div className="sched-card">
        <h3 className="guide-title">Botões</h3>
        <div className="guide-row">
          <button type="button" className="button-primary">
            Principal
          </button>
          <button type="button" className="button-secondary">
            Secundário
          </button>
        </div>
        <div className="guide-row">
          <button type="button" className="button-primary" disabled>
            Desativado
          </button>
          <button type="button" className="button-secondary" disabled>
            Desativado
          </button>
        </div>
        <div className="guide-row">
          <button type="button" className="button-danger">
            Perigo
          </button>
          <button type="button" className="button-secondary button-remove">
            Remover
          </button>
        </div>
      </div>

      <div className="sched-card">
        <h3 className="guide-title">Campos</h3>
        <label className="sched-field">
          Texto
          <input type="text" value={text} placeholder="Escreva aqui" onChange={(e) => setText(e.target.value)} />
        </label>
        <div className="sched-field">
          <span id="guide-radio">Escolha única</span>
          <RadioOptions
            options={[
              { value: 'yes', label: 'Sim' },
              { value: 'no', label: 'Não' },
            ]}
            value={answer}
            onChange={setAnswer}
            labelledBy="guide-radio"
          />
        </div>
        <label className="guide-check">
          <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
          Checkbox
        </label>
        <div className="guide-switch">
          <span id="guide-switch">Chave de ligar</span>
          <Switch checked={on} onChange={setOn} labelledBy="guide-switch" />
        </div>
      </div>

      <div className="sched-card">
        <h3 className="guide-title">Selos</h3>
        <div className="guide-badges">
          <span className="sched-badge">Em breve</span>
          <span className="sched-badge avail-badge-special">Especial</span>
          <span className="sched-badge avail-badge-answered">Respondido</span>
          <span className="sched-badge avail-badge-pending">Pendente</span>
          <span className="sched-badge avail-badge-cannot">Não posso</span>
          <span className="sched-badge avail-badge-closed">Encerrado</span>
        </div>
      </div>

      <div className="sched-card">
        <h3 className="guide-title">Avisos</h3>
        <p className="avail-notice">Destaque dentro de uma tela.</p>
        <div className="swap-warning">
          <h2>Aviso</h2>
          <p>Algo pede a sua atenção.</p>
        </div>
        {!closed.includes('ok') && <Toast kind="ok" text="Deu certo." onClose={() => setClosed((c) => [...c, 'ok'])} />}
        {!closed.includes('error') && (
          <Toast kind="error" text="Algo deu errado." onClose={() => setClosed((c) => [...c, 'error'])} />
        )}
      </div>
    </>
  )
}

export default StyleGuidePage
