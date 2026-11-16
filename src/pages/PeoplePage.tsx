import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import ActionButton from '../components/ActionButton'
import Icon from '../components/Icon'
import { ApiError } from '../services/AuthService'
import { failureMessage } from '../services/errors'
import { getConnections, requestConnection, searchPeople } from '../services/GraphService'
import type { Connection, SearchInput, SearchMode, SearchResult } from '../types/graph'
import ProfileAvatar from '../components/graph/ProfileAvatar'

function PeopleLoading() {
  return <div className="people-loading" role="status">
    <span className="people-spinner" aria-hidden="true" />
    <span className="sr-only">Buscando pessoas...</span>
    <div className="people-skeleton-grid" aria-hidden="true">
      {[0, 1, 2].map(item => <article className="person-skeleton" key={item}><i /><span><b /><small /><em /></span></article>)}
    </div>
  </div>
}

export default function PeoplePage({ userId, onError, onChanged }: { userId: string; onError: (error: unknown) => void; onChanged?: () => Promise<void> }) {
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState<SearchMode>('proximity')
  const [input, setInput] = useState<SearchInput | null>(null)
  const [result, setResult] = useState<SearchResult | null>(null)
  const [connections, setConnections] = useState<Connection[]>([])
  const [loading, setLoading] = useState(false)
  const [pending, setPending] = useState<string | null>(null)
  const lock = useRef(false)
  const mounted = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])
  useEffect(() => {
    if (!input) return
    const controller = new AbortController()
    let active = true
    Promise.all([searchPeople(input, controller.signal), getConnections(controller.signal)]).then(([next, items]) => {
      if (active) { setResult(next); setConnections(items) }
    }).catch(cause => {
      if (active) { setError(failureMessage(cause)); if (cause instanceof ApiError && cause.status === 401) onError(cause) }
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false; controller.abort() }
  }, [input, retry, onError])
  function submit(event: FormEvent) {
    event.preventDefault()
    if (!query.trim()) return
    setLoading(true); setError(''); setResult(null); setNotice(''); setInput({ query: query.trim(), mode, limit: 10, offset: 0 })
  }
  async function connect(id: string) {
    if (lock.current) return
    lock.current = true; setPending(id); setError(''); setNotice('')
    try {
      const connection = await requestConnection(id)
      if (mounted.current) { setConnections(items => [...items.filter(item => item.id !== connection.id), connection]); setNotice('Solicitação de conexão enviada.'); void onChanged?.().catch(onError) }
    } catch (cause) {
      if (!mounted.current) return
      setError(failureMessage(cause))
      if (cause instanceof ApiError && cause.status === 401) onError(cause)
      if (cause instanceof ApiError && cause.status === 409) {
        // Invalida os controles até reconciliar um vínculo criado em outra sessão.
        setLoading(true); setError(''); setResult(null); setRetry(value => value + 1); setNotice(cause.message); void onChanged?.().catch(onError)
      }
    } finally { lock.current = false; if (mounted.current) setPending(null) }
  }
  return <section className="content-card people-page"><h1>Pessoas</h1>
    <p>Busque pessoas por afinidade com sua consulta.</p>
    <form className="auth-form" onSubmit={submit}>
      <div className="form-field"><label htmlFor="people-query">O que você procura?</label><input id="people-query" value={query} onChange={event => setQuery(event.target.value)} placeholder="Ex.: alumni do Itaú com experiência em dados" required maxLength={4000} /></div>
      <div className="form-field"><label htmlFor="people-mode">Ordenar por</label><select id="people-mode" value={mode} onChange={event => setMode(event.target.value as SearchMode)}><option value="proximity">Proximidade</option><option value="relevance">Relevância</option></select></div>
      <div className="form-actions"><ActionButton type="submit" label="Buscar pessoas" icon="search" variant="action" iconOnly aria-busy={loading || undefined} disabled={!query.trim() || pending !== null} /></div>
    </form>
    {loading && <PeopleLoading />}
    {error && <p role="alert" className="form-error">{error}<ActionButton label="Tentar novamente" icon="arrowRight" variant="neutral" onClick={() => { setLoading(true); setError(''); setResult(null); setRetry(value => value + 1) }} /></p>}
    {notice && <p role="status">{notice}</p>}
    {result && <div className="people-results" aria-label="Resultados da busca">
      <div className="people-results-head"><div><span>{result.total}</span><p>{result.total === 1 ? 'pessoa encontrada' : 'pessoas encontradas'}</p></div>{result.indexing_pending > 0 && <small>Alguns perfis aguardam indexação e ainda não aparecem na busca.</small>}</div>
      {result.results.length > 0 && <p className="semantic-search-note"><Icon name="info" />Resultados aproximados por afinidade com o perfil. Confirme empresa, experiência e interesses no perfil antes de considerar uma correspondência exata.</p>}
      {!result.results.length && <div className="people-empty"><span>⌕</span><h2>Nenhuma pessoa encontrada.</h2><p>Nenhum perfil atingiu afinidade suficiente. A busca compara sua frase com as informações preenchidas; tente acrescentar curso, empresa, experiência ou interesse.</p></div>}
      <div className="people-grid">{result.results.map(item => {
        const person = result.graph.nodes.find(node => node.id === item.profile_id)
        const connection = connections.find(value => [value.user_a_id, value.user_b_id].includes(item.profile_id))
        const label = connection?.status === 'accepted' ? 'Conexão confirmada' : connection ? (connection.requested_by === userId ? 'Solicitação enviada' : 'Solicitação recebida') : 'Solicitar conexão'
        return <article className="person-result-card" key={item.profile_id}>
          <header>{person && <ProfileAvatar profile={person} className="person-result-avatar" />}<div><h2>{person?.name ?? item.profile_id}</h2>{person?.course && <span>{person.course}</span>}</div></header>
          <p className="preserve-lines person-result-bio">{person?.bio || 'Este perfil ainda não adicionou uma apresentação.'}</p>
          <span className="approximation-badge">Resultado aproximado</span>
          <div className="person-result-actions"><ActionButton label={label} icon={connection?.status === 'accepted' ? 'check' : 'plus'} variant={connection ? 'neutral' : 'success'} iconOnly busy={pending === item.profile_id} busyLabel="Enviando solicitação" disabled={!!connection || pending !== null || item.profile_id === userId} onClick={() => void connect(item.profile_id)} />
            <Link className="action-button is-action is-icon-only" data-tooltip={`Ver caminho até ${person?.name ?? 'esta pessoa'}`} aria-label={`Ver caminho até ${person?.name ?? 'esta pessoa'}`} to={`/people/${encodeURIComponent(item.profile_id)}/path`}><Icon name="eye" /></Link></div>
        </article>
      })}</div>
      <div className="actions pagination-actions" aria-label="Paginação"><ActionButton label="Anterior" icon="arrowLeft" variant="neutral" iconOnly disabled={result.offset === 0 || pending !== null} onClick={() => { setLoading(true); setError(''); setResult(null); setInput({ ...input!, offset: Math.max(0, result.offset - result.limit) }) }} />
        <span>{result.total} pessoa(s) encontrada(s)</span><ActionButton label="Próxima" icon="arrowRight" variant="neutral" iconOnly disabled={result.offset + result.limit >= result.total || pending !== null} onClick={() => { setLoading(true); setError(''); setResult(null); setInput({ ...input!, offset: result.offset + result.limit }) }} /></div>
    </div>}
  </section>
}
