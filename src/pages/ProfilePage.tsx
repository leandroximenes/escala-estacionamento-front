import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ApiError, updateProfile, type ProfileField, type ProfileFieldErrors } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import DatePicker from '../components/DatePicker'
import './ProfilePage.css'

const MESSAGES: Record<ProfileField, Record<'required' | 'invalid', string>> = {
  screenName: {
    required: 'Informe como você gostaria de ser chamado.',
    invalid: 'Use no máximo 50 caracteres.',
  },
  birthDate: {
    required: 'Informe a data de nascimento.',
    invalid: 'Data inválida. Ela não pode estar no futuro.',
  },
  whatsapp: {
    required: 'Informe o número do WhatsApp.',
    invalid: 'Use DDD + celular com 9 dígitos, ex.: (61) 99999-8888.',
  },
}

/** Formata os dígitos como (DD) 9XXXX-XXXX enquanto a pessoa digita. */
function maskWhatsApp(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 11)
  if (d.length === 0) return ''
  if (d.length <= 2) return `(${d}`
  const ddd = d.slice(0, 2)
  const rest = d.slice(2)
  return rest.length <= 5 ? `(${ddd}) ${rest}` : `(${ddd}) ${rest.slice(0, 5)}-${rest.slice(5)}`
}

type Props = {
  /** onboarding: cadastro obrigatório (/cadastro). edit: "Meus dados" (/meus-dados). */
  mode: 'onboarding' | 'edit'
}

function ProfilePage({ mode }: Props) {
  const editing = mode === 'edit'
  const { state, setUser, signOut } = useAuth()
  const navigate = useNavigate()
  const user = state.status === 'authenticated' ? state.user : null

  // Sugestão: nome e sobrenome do Google; a pessoa pode trocar.
  const [screenName, setScreenName] = useState(user?.screenName ?? user?.name ?? '')
  const [birthDate, setBirthDate] = useState(user?.birthDate ?? '')
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp ? maskWhatsApp(user.whatsapp.slice(3)) : '')
  const [errors, setErrors] = useState<ProfileFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  if (!user) return null // o AuthGate já impede chegar aqui deslogado

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    setFormError(null)
    try {
      const updated = await updateProfile({ screenName, birthDate, whatsapp })
      setUser(updated)
      navigate('/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setErrors(err.fields as ProfileFieldErrors)
      } else if (!(err instanceof ApiError && err.status === 401)) {
        setFormError('Não foi possível salvar agora. Tente de novo.')
      }
      setSaving(false)
    }
  }

  const fieldError = (field: ProfileField) => {
    const code = errors[field]
    return code ? (
      <p className="field-error" id={`${field}-error`} role="alert">
        {MESSAGES[field][code]}
      </p>
    ) : null
  }

  return (
    <main className="profile">
      <header className="profile-header">
        <Avatar user={user} size={72} />
        <h1>{editing ? 'Meus dados' : 'Complete seu cadastro'}</h1>
        <p className="profile-hint">
          {editing ? 'Altere como você aparece no app e seu contato.' : 'Só falta isso para começar a usar o app.'}
        </p>
      </header>

      <form className="profile-form" onSubmit={submit} noValidate>
        <label className="field">
          <span>Como gostaria de ser chamado?</span>
          <input
            type="text"
            name="screenName"
            value={screenName}
            onChange={(e) => setScreenName(e.target.value)}
            maxLength={50}
            autoComplete="nickname"
            required
            aria-invalid={!!errors.screenName}
            aria-describedby={errors.screenName ? 'screenName-error' : undefined}
          />
          {fieldError('screenName')}
        </label>

        <div className="field">
          <span id="birthDate-label">Data de nascimento</span>
          <DatePicker
            value={birthDate}
            onChange={setBirthDate}
            title="Data de nascimento"
            labelledBy="birthDate-label"
            describedBy={errors.birthDate ? 'birthDate-error' : undefined}
            invalid={!!errors.birthDate}
          />
          {fieldError('birthDate')}
        </div>

        <label className="field">
          <span>WhatsApp</span>
          <span className="phone">
            <span className="phone-country" aria-label="Brasil, código 55">
              +55
            </span>
            <input
              type="tel"
              name="whatsapp"
              value={whatsapp}
              onChange={(e) => setWhatsapp(maskWhatsApp(e.target.value))}
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="(61) 99999-8888"
              required
              aria-invalid={!!errors.whatsapp}
              aria-describedby={errors.whatsapp ? 'whatsapp-error' : undefined}
            />
          </span>
          {fieldError('whatsapp')}
        </label>

        {formError && (
          <p className="field-error" role="alert">
            {formError}
          </p>
        )}

        <button type="submit" className="button-primary" disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
        {editing ? (
          <button type="button" className="button-link" onClick={() => navigate('/')}>
            Voltar
          </button>
        ) : (
          <button type="button" className="button-link" onClick={() => void signOut()}>
            Sair
          </button>
        )}
      </form>
    </main>
  )
}

export default ProfilePage
