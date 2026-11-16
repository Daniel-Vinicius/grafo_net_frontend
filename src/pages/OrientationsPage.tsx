import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../services/AuthService'
import { getParticipations, getProjects, reviewParticipation } from '../services/ResearchService'
import type { ParticipationStatus, Project, ReceivedParticipation } from '../types/profile'
import { failureMessage } from '../services/errors'
import ActionButton from '../components/ActionButton'

const labels: Record<ParticipationStatus, string> = { pending: 'Pendentes', confirmed: 'Confirmadas', rejected: 'Rejeitadas' }
const descriptions: Record<ParticipationStatus, string> = {
  pending: 'Solicitações que precisam da sua confirmação',
  confirmed: 'Orientações reconhecidas por você',
  rejected: 'Solicitações que não foram confirmadas',
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase()
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
}

export default function OrientationsPage({ onError }: { onError: (error: unknown) => void }) {
  const [projects, setProjects] = useState<Project[]>([])
  const [status, setStatus] = useState<ParticipationStatus>('pending')
  const [items, setItems] = useState<ReceivedParticipation[] | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const lock = useRef(false)
  const mounted = useRef(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    Promise.all([getParticipations(status, controller.signal), getProjects(controller.signal)]).then(([next, catalog]) => { if (active) { setItems(next); setProjects(catalog) } }).catch(cause => {
      if (active) { setError(failureMessage(cause)); if (cause instanceof ApiError && cause.status === 401) onError(cause) }
    })
    return () => { active = false; controller.abort() }
  }, [status, retry, onError])
  async function review(id: string, decision: 'confirmed' | 'rejected') {
    if (lock.current) return
    lock.current = true; setBusy(id); setError(''); setNotice('')
    try {
      await reviewParticipation(id, decision)
      if (mounted.current) { setItems(null); setRetry(value => value + 1); setNotice(decision === 'confirmed' ? 'Orientação confirmada.' : 'Orientação rejeitada.') }
    } catch (cause) {
      if (!mounted.current) return
      setError(failureMessage(cause))
      if (cause instanceof ApiError && cause.status === 401) onError(cause)
      if (cause instanceof ApiError && (cause.status === 409 || cause.status === 404)) {
        setItems(null); setError(''); setNotice(cause.message); setRetry(value => value + 1)
      }
    } finally { lock.current = false; if (mounted.current) setBusy(null) }
  }
  return <section className="content-card orientations-page">
    <header className="orientations-head">
      <div><span className="section-kicker">Pesquisa acadêmica</span><h1>Orientações</h1><p>Acompanhe e confirme os vínculos de iniciação científica informados pelos alunos.</p></div>
      <div className="orientation-filter"><label htmlFor="orientation-status">Situação</label><select id="orientation-status" disabled={busy !== null} value={status} onChange={event => { setItems(null); setError(''); setNotice(''); setStatus(event.target.value as ParticipationStatus) }}>
        {Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></div>
    </header>
    <div className="orientation-overview"><div><strong>{items?.length ?? '—'}</strong><span>{labels[status].toLowerCase()}</span></div><p>{descriptions[status]}</p></div>
    {notice && <p className="orientation-notice" role="status">{notice}</p>}
    {error && <p className="form-error" role="alert">{error}<ActionButton label="Tentar novamente" icon="arrowRight" variant="neutral" onClick={() => { setItems(null); setError(''); setRetry(value => value + 1) }} /></p>}
    {!items && !error && <div className="orientation-loading" role="status"><span className="people-spinner" aria-hidden="true" /><span className="sr-only">Carregando orientações...</span><div aria-hidden="true" /><div aria-hidden="true" /></div>}
    {items?.length === 0 && <div className="orientation-empty"><span><IconPlaceholder /></span><h2>Nenhuma orientação nesta situação.</h2><p>Quando houver uma solicitação, ela aparecerá aqui.</p></div>}
    {items && items.length > 0 && <div className="orientation-grid">{items.map(({ profile_id, profile_name, participation }) => {
      const project = projects.find(item => item.id === participation.project_id)
      return <article className="orientation-card" key={`${profile_id}:${participation.id}`}>
        <header><span className="orientation-avatar" aria-hidden="true">{initials(profile_name)}</span><div><h2>{profile_name}</h2><span>{participation.role}</span></div><span className={`orientation-status is-${participation.status}`}>Situação: {labels[participation.status]}</span></header>
        <div className="orientation-project"><span>Projeto de IC</span><strong>{project?.title ?? participation.project_id}</strong>{project?.description && <p>{project.description}</p>}</div>
        <div className="orientation-period"><span>Período</span><strong>{formatDate(participation.start_date)} — {participation.end_date ? formatDate(participation.end_date) : 'em andamento'}</strong></div>
        {participation.status === 'pending' && <footer><p>Confirme apenas se você reconhece esta orientação.</p><div className="orientation-actions"><ActionButton label="Confirmar" icon="check" variant="success" busy={busy === participation.id} busyLabel="Confirmando" disabled={busy !== null && busy !== participation.id} onClick={() => void review(participation.id, 'confirmed')} /><ActionButton label="Rejeitar" icon="close" variant="danger" disabled={busy !== null} onClick={() => void review(participation.id, 'rejected')} /></div></footer>}
      </article>
    })}</div>}
  </section>
}

function IconPlaceholder() {
  return <span aria-hidden="true">✓</span>
}
