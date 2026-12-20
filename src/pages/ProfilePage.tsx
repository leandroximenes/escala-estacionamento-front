import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import {
  ApiError,
  findRosterMatch,
  updateProfile,
  type ProfileField,
  type ProfileFieldErrors,
  type Sex,
} from '../api/client'
import { useAuth } from '../auth/AuthContext'
import Avatar from '../components/Avatar'
import DatePicker from '../components/DatePicker'
import PageHeader from '../components/PageHeader'
import './MonthsPage.css' // .sched-segmented (Homem/Mulher)
import './ProfilePage.css'

type ErrorCode = NonNullable<ProfileFieldErrors[ProfileField]>

const MESSAGES: Record<ProfileField, Partial<Record<ErrorCode, string>>> = {
  screenName: {
    required: 'Informe como você gostaria de ser chamado.',
    invalid: 'Use no máximo 50 caracteres.',
    in_use: 'Este nome já está em uso. Use um sobrenome ou apelido.',
  },
  birthDate: {
    required: 'Informe a data de nascimento.',
    invalid: 'Data inválida. Ela não pode estar no futuro.',
  },
  whatsapp: {
    required: 'Informe o número do WhatsApp.',
    invalid: 'Use DDD + celular com 9 dígitos, ex.: (61) 99999-8888.',
    in_use: 'Este WhatsApp já está em uso por outra pessoa.',
  },
  sex: {
    required: 'Escolha uma opção.',
    invalid: 'Escolha uma opção.',
  },
}

const SEX_OPTIONS: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Homem' },
  { value: 'female', label: 'Mulher' },
]

/** Os 11 dígitos de um celular completo (DDD + 9 dígitos começando com 9), ou null. */
function completeWhatsApp(masked: string): string | null {
  const d = masked.replace(/\D/g, '')
  return d.length === 11 && d[2] === '9' ? d : null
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

  // Pessoa nova vê o nome em branco; com pré-cadastro, ele vem da busca.
  const [screenName, setScreenName] = useState(user?.screenName ?? '')
  const [birthDate, setBirthDate] = useState(user?.birthDate ?? '')
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp ? maskWhatsApp(user.whatsapp.slice(3)) : '')
  const [sex, setSex] = useState<Sex | ''>(user?.sex ?? '')
  const [errors, setErrors] = useState<ProfileFieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  // Cadastro em dois passos: primeiro só o WhatsApp. Com o número completo, o
  // app procura um pré-cadastro e mostra os outros campos (preenchidos ou em
  // branco). Depois de aparecerem, eles não somem mais.
  const [revealed, setRevealed] = useState(editing || !!user?.whatsapp)
  const [searching, setSearching] = useState(false)
  const lookedUp = useRef<string | null>(null) // último número buscado
  const fullNumber = editing ? null : completeWhatsApp(whatsapp)

  useEffect(() => {
    if (!fullNumber || fullNumber === lookedUp.current) return
    lookedUp.current = fullNumber
    const controller = new AbortController()
    setSearching(true)
    findRosterMatch(fullNumber, controller.signal)
      .then((match) => {
        if (match) {
          setScreenName(match.screenName ?? '')
          setBirthDate(match.birthDate ?? '')
          setSex(match.sex ?? '')
        }
      })
      .catch(() => {
        // Sem a busca (rede, 409...), segue com os campos como estão.
      })
      .finally(() => {
        if (controller.signal.aborted) return // a limpeza abaixo já cuidou
        setSearching(false)
        setRevealed(true)
      })
    return () => {
      controller.abort()
      setSearching(false)
      lookedUp.current = null // o número ainda não foi resolvido: buscar de novo
    }
  }, [fullNumber])

  if (!user) return null // o AuthGate já impede chegar aqui deslogado

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrors({})
    setFormError(null)
    try {
      // Com o WhatsApp de um pré-cadastro, o usuário devolvido é o pré-cadastro
      // (outro id); a sessão continua a mesma.
      const updated = await updateProfile({ screenName, birthDate, whatsapp, sex })
      setUser(updated)
      navigate('/', { replace: true })
    } catch (err) {
      if (err instanceof ApiError && err.code === 'whatsapp_in_use') {
        setErrors({ whatsapp: 'in_use' })
      } else if (err instanceof ApiError && err.code === 'screen_name_in_use') {
        setErrors({ screenName: 'in_use' })
      } else if (err instanceof ApiError && err.fields) {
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

  const whatsappField = (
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
      {searching && <span className="profile-searching">Procurando seu cadastro…</span>}
    </label>
  )

  return (
    <main className={editing ? 'profile profile-edit' : 'profile'}>
      {/* No cadastro obrigatório não há para onde voltar: só "Sair". */}
      {editing && <PageHeader title="Meus dados" backTo="/" />}
      <header className="profile-header">
        <Avatar user={user} size={72} />
        {!editing && <h1>Complete seu cadastro</h1>}
        <p className="profile-hint">
          {editing ? 'Altere como você aparece no app e seu contato.' : 'Só falta isso para começar a usar o app.'}
        </p>
      </header>

      <form className="profile-form" onSubmit={submit} noValidate>
        {!editing && whatsappField}

        {revealed && (
          <>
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

            <div className="field">
              <span id="sex-label">Sexo</span>
              <div
                className="sched-segmented"
                role="group"
                aria-labelledby="sex-label"
                aria-invalid={!!errors.sex}
                aria-describedby={errors.sex ? 'sex-error' : undefined}
              >
                {SEX_OPTIONS.map((o) => (
                  <button key={o.value} type="button" aria-pressed={sex === o.value} onClick={() => setSex(o.value)}>
                    {o.label}
                  </button>
                ))}
              </div>
              {fieldError('sex')}
            </div>
          </>
        )}

        {editing && whatsappField}

        {formError && (
          <p className="field-error" role="alert">
            {formError}
          </p>
        )}

        <button type="submit" className="button-primary" disabled={saving || !revealed}>
          {saving ? 'Salvando…' : 'Salvar'}
        </button>
        {!editing && (
          <button type="button" className="button-link" onClick={() => void signOut()}>
            Sair
          </button>
        )}
      </form>
    </main>
  )
}

export default ProfilePage
