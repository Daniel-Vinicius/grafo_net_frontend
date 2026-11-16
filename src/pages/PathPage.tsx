import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../services/AuthService'
import { getPath } from '../services/GraphService'
import type { PathResult } from '../types/graph'
import { failureMessage } from '../services/errors'
import ActionButton from '../components/ActionButton'
import Icon from '../components/Icon'
import LoadingScreen from '../components/LoadingScreen'
import ProfileAvatar from '../components/graph/ProfileAvatar'

const edgeLabels = { close: 'Conexão próxima', class: 'Mesma turma', entity: 'Mesma entidade', ic: 'Orientação de IC' }
export default function PathPage({ onError }: { onError: (error: unknown) => void }) {
  const { personId = '' } = useParams()
  const [response, setResponse] = useState<{ personId: string; version: number; data: PathResult | null; error: string } | null>(null)
  const [retry, setRetry] = useState(0)
  const current = response?.personId === personId && response.version === retry ? response : null
  const data = current?.data
  const error = current?.error
  useEffect(() => {
    let active = true
    const controller = new AbortController()
    getPath(personId, controller.signal).then(next => { if (active) setResponse({ personId, version: retry, data: next, error: '' }) }).catch(cause => {
      if (!active) return
      setResponse({ personId, version: retry, data: null, error: cause instanceof ApiError && cause.status === 404 ? 'Pessoa inexistente ou inativa.' : failureMessage(cause) })
      if (cause instanceof ApiError && cause.status === 401) onError(cause)
    })
    return () => { active = false; controller.abort() }
  }, [personId, retry, onError])
  const target = data?.path ? data.graph.nodes.find(node => node.id === data.path!.user_ids.at(-1)) : null
  return <section className="content-card path-page">
    <div className="path-page-head">
      <Link className="path-back" to="/people"><Icon name="arrowLeft" />Voltar à busca</Link>
      <div><p className="eyebrow">Rede de confiança</p><h1>{target ? `Caminho até ${target.name}` : 'Caminho até uma pessoa'}</h1><p>Veja quem conecta você a essa pessoa e o contexto de cada vínculo.</p></div>
    </div>
    {error ? <p className="form-error" role="alert">{error}<ActionButton label="Tentar novamente" icon="arrowRight" variant="neutral" onClick={() => setRetry(value => value + 1)} /></p> : !data ? <LoadingScreen message="Consultando caminho..." /> : !data.path ? <div className="path-empty"><span>?</span><h2>Nenhum caminho conhecido</h2><p>Não há caminho até esta pessoa.</p></div> : <>
      <div className="path-summary-card">
        <div><strong>{data.path.cost.hops}</strong><span>{data.path.cost.hops === 1 ? 'etapa' : 'etapas'}</span></div>
        <div><strong>{data.path.cost.contextual_edges}</strong><span>{data.path.cost.contextual_edges === 1 ? 'vínculo contextual' : 'vínculos contextuais'}</span></div>
      </div>
      <ol className="network-path">{data.path.user_ids.map((id, index) => {
        const person = data.graph.nodes.find(node => node.id === id)
        const step = data.path!.steps.find(item => item.order === index + 1)
        const edge = data.graph.edges.find(item => item.id === step?.edge_id)
        const context = typeof edge?.context.title === 'string' ? edge.context.title : typeof edge?.context.name === 'string' ? edge.context.name : ''
        return <li key={id} className="path-step">
          <article className="path-person-card">
            {person && <ProfileAvatar profile={person} className="path-avatar" />}
            <div><span>{index === 0 ? 'Ponto de partida' : index === data.path!.user_ids.length - 1 ? 'Destino' : `Ponte ${index}`}</span><strong>{person?.name ?? id}</strong>{person?.course && <p>{person.course}</p>}</div>
          </article>
          {edge && <div className={`path-edge is-${edge.type}`}><i /><span>Vínculo: {edgeLabels[edge.type]}{context ? ` · ${context}` : ''}</span></div>}
        </li>
      })}</ol>
    </>}
  </section>
}
