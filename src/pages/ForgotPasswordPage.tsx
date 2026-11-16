import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import ActionButton from '../components/ActionButton'
import AuthLayout from '../components/AuthLayout'
import { requestPasswordReset } from '../services/AuthService'
import { getErrorMessage } from '../services/apiClient'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError('')
    try {
      await requestPasswordReset(email.trim())
      setSent(true)
    } catch (cause) {
      setError(getErrorMessage(cause))
    } finally {
      setBusy(false)
    }
  }

  return <AuthLayout eyebrow="Recupere seu acesso" title={sent ? 'Confira seu e-mail' : 'Esqueceu sua senha?'} description={sent ? 'Enviamos as próximas instruções, caso exista uma conta ativa para o e-mail informado.' : 'Informe o e-mail institucional usado no GrafoNet.'}>
    {error && <p className="form-error" role="alert">{error}</p>}
    {sent
      ? <div className="recovery-success"><span aria-hidden="true">✓</span><p className="form-success" role="status">Por segurança, mostramos a mesma confirmação para todos os e-mails. O link recebido é válido por 30 minutos.</p><Link className="auth-back-link" to="/login">Voltar ao login</Link></div>
      : <form className="auth-form" onSubmit={submit} aria-busy={busy}>
        <div className="form-field"><label htmlFor="recovery-email">E-mail institucional</label><div className="input-group"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg><input id="recovery-email" name="email" type="email" autoComplete="email" placeholder="voce@al.insper.edu.br" value={email} onChange={event => setEmail(event.target.value)} required /></div></div>
        <div className="auth-form-footer"><Link className="auth-back-link" to="/login">Voltar ao login</Link><ActionButton type="submit" label="Enviar link" icon="send" variant="action" busy={busy} busyLabel="Enviando" /></div>
      </form>}
  </AuthLayout>
}
