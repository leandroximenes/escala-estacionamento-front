import { useState } from 'react'
import type { User } from '../api/client'
import './Avatar.css'

/** Foto do Google ou, sem foto (ou se ela não carregar), a inicial do nome de exibição. */
/** O que o avatar usa de um usuário (serve para User e para PendingUser). */
type AvatarUser = Pick<User, 'name' | 'pictureUrl'> & { screenName?: string | null }

function Avatar({ user, size = 64 }: { user: AvatarUser; size?: number }) {
  const [failed, setFailed] = useState(false)
  const displayName = user.screenName ?? user.name ?? ''
  const initial = displayName.trim().charAt(0).toLocaleUpperCase('pt-BR') || '?'

  if (user.pictureUrl && !failed) {
    return (
      <img
        className="avatar"
        src={user.pictureUrl}
        alt=""
        width={size}
        height={size}
        // As URLs de foto do Google às vezes recusam pedidos com referrer.
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <span className="avatar avatar-initial" style={{ width: size, height: size, fontSize: size * 0.45 }} aria-hidden="true">
      {initial}
    </span>
  )
}

export default Avatar
