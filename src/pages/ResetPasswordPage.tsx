import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import ActionButton from '../components/ActionButton'
import AuthLayout from '../components/AuthLayout'
import PasswordField from '../components/PasswordField'
import { resetPassword } from '../services/AuthService'
import { getErrorMessage } from '../services/apiClient'

export default function ResetPasswordPage({ onReset }: { onReset: () => void }) {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (password !== confirmation) { setError('As senhas não coincidem.'); return }
    setBusy(true); setError('')
    try {
      await resetPassword(token!, password)
      onReset()
    } catch (cause) {
      setError(getErrorMessage(cause))
      setBusy(false)
    }
  }

  if (!token) return <AuthLayout eyebrow="Recupere seu acesso" title="Link inválido" description="Este endereço não contém um token de recuperação.">
    <p className="form-error" role="alert">Solicite um novo link para redefinir sua senha.</p>
    <Link className="auth-back-link" to="/forgot-password">Solicitar novo link</Link>
  </AuthLayout>

  return <AuthLayout eyebrow="Recupere seu acesso" title="Crie uma nova senha" description="Use pelo menos 8 caracteres. Ao concluir, as sessões antigas serão encerradas.">
    {error && <p className="form-error" role="alert">{error}</p>}
    <form className="auth-form" onSubmit={submit} aria-busy={busy}>
      <PasswordField id="new-password" label="Nova senha" value={password} onChange={setPassword} autoComplete="new-password" placeholder="Mínimo de 8 caracteres" minLength={8} />
      <PasswordField id="password-confirmation" label="Confirme a nova senha" value={confirmation} onChange={setConfirmation} autoComplete="new-password" placeholder="Digite novamente" minLength={8} />
      <p className="password-guidance">O link funciona uma única vez e expira após 30 minutos.</p>
      <div className="auth-form-footer"><Link className="auth-back-link" to="/login">Cancelar</Link><ActionButton type="submit" label="Salvar nova senha" icon="save" variant="success" busy={busy} busyLabel="Salvando" /></div>
    </form>
  </AuthLayout>
}
