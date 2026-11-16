import { useCallback, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router'
import LoadingScreen from './components/LoadingScreen'
import ActionButton from './components/ActionButton'
import LoginPage from './pages/LoginPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import ProfileWorkspace from './pages/ProfileWorkspace'
import RegisterPage from './pages/RegisterPage'
import { AuthProvider } from './context/state'
import { useAuth } from './context/authContext'
import './App.css'

function SessionApp() {
  const { user, loading, error, sessionPending, refreshMe, clearSession } = useAuth()
  const [notice, setNotice] = useState<string | null>(null)
  const navigate = useNavigate()
  const endSession = useCallback((message: string) => {
    clearSession(); setNotice(message); navigate('/login', { replace: true })
  }, [clearSession, navigate])
  const finishRegistration = useCallback(() => {
    setNotice('Cadastro concluído. Agora você já pode entrar.'); navigate('/login', { replace: true })
  }, [navigate])
  const finishPasswordReset = useCallback(() => {
    setNotice('Senha redefinida. Entre com sua nova senha.'); navigate('/login', { replace: true })
  }, [navigate])
  if (sessionPending) return <main className="app-shell"><section className={loading ? undefined : 'content-card'} aria-busy={loading}>
    {loading ? <LoadingScreen message="Verificando sua sessão..." /> : <><p role="alert">{error}</p><div className="form-actions">
      <ActionButton label="Voltar ao login" icon="arrowLeft" variant="neutral" onClick={() => endSession('Entre novamente.')} />
      <ActionButton label="Tentar novamente" icon="arrowRight" variant="action" onClick={() => void refreshMe()} />
    </div></>}
  </section></main>
  if (user) return <Routes>
    <Route path="/login" element={<Navigate to="/" replace />} />
    <Route path="/register" element={<Navigate to="/" replace />} />
    <Route path="/forgot-password" element={<Navigate to="/" replace />} />
    <Route path="/reset-password" element={<Navigate to="/" replace />} />
    <Route path="*" element={<ProfileWorkspace user={user} onSessionEnd={endSession} />} />
  </Routes>
  return <Routes>
    <Route path="/login" element={<LoginPage notice={notice} />} />
    <Route path="/register" element={<RegisterPage onRegistered={finishRegistration} />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/reset-password" element={<ResetPasswordPage onReset={finishPasswordReset} />} />
    <Route path="*" element={<Navigate to="/login" replace />} />
  </Routes>
}
export default function App() {
  return <BrowserRouter><AuthProvider><SessionApp /></AuthProvider></BrowserRouter>
}
