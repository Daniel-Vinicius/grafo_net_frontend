import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import ActionButton from '../components/ActionButton'
import ConfirmModal from '../components/ConfirmModal'
import ProfileAvatar from '../components/graph/ProfileAvatar'
import { acceptConnection, removeConnection } from '../services/GraphService'
import { getProfileById } from '../services/ProfileService'
import type { Connection } from '../types/graph'
import type { Profile } from '../types/profile'
import { describeProfile, plural } from '../utils/profileText'

const limit = 10
interface Props { meId: string; connections: Connection[]; onChanged: () => Promise<void>; onError: (error: unknown) => void }
type ConnectionRemoval = { item: Connection; action: 'remove' | 'reject' | 'cancel' }
export default function ConnectionsPage({ meId, connections, onChanged, onError }: Props) {
  const [people, setPeople] = useState(new Map<string, Profile>())
  const [busy, setBusy] = useState(false)
  const [removal, setRemoval] = useState<ConnectionRemoval | null>(null)
  const navigate = useNavigate()
  const other = (item: Connection) => item.user_a_id === meId ? item.user_b_id : item.user_a_id
  const ids = connections.map(other).sort().join(',')
  useEffect(() => {
    let active = true
    // GET /connections traz só os ids; o perfil de cada pessoa vem à parte.
    Promise.all(ids.split(',').filter(Boolean).map(getProfileById))
      .then(found => { if (active) setPeople(new Map(found.map(item => [item.id, item]))) })
      .catch(error => { if (active) onError(error) })
    return () => { active = false }
  }, [ids, onError])
  async function run(operation: () => Promise<void>) {
    setBusy(true)
    try { await operation(); await onChanged(); return true } catch (error) { onError(error); return false } finally { setBusy(false) }
  }
  function card(item: Connection, actions: ReactNode) {
    const person = people.get(other(item))
    if (!person) return null
    return <article className="connection-card" key={item.id}>
      <ProfileAvatar profile={person} className="mini-avatar" />
      <h3>{person.name}</h3>
      <p>{describeProfile(person)}</p>
      <div className="tag-row">{person.entities[0] && <span className="tag">{person.entities[0].name}</span>}</div>
      <div className="connection-actions">{actions}</div>
    </article>
  }
  const accepted = connections.filter(item => item.status === 'accepted')
  const received = connections.filter(item => item.status === 'pending' && item.requested_by !== meId)
  const sent = connections.filter(item => item.status === 'pending' && item.requested_by === meId)
  return <div className="wide-view">
    <div className="page-heading"><div><p className="eyebrow">Sua base de confiança</p><h1>Conexões próximas</h1><p>Relações confirmadas que formam o primeiro nível da sua rede.</p></div></div>
    <div className="limit-card">
      <div><span>Limite de conexões próximas</span><strong>{accepted.length} de {limit}</strong><p>O limite preserva o significado das relações no grafo.</p></div>
      <div className="limit-meter" role="progressbar" aria-valuenow={accepted.length} aria-valuemin={0} aria-valuemax={limit} aria-label="Conexões usadas"><i style={{ width: `${accepted.length / limit * 100}%` }} /></div>
    </div>
    {received.length > 0 && <><h2 className="connection-heading">{plural(received.length, 'pedido recebido', 'pedidos recebidos')}</h2><div className="connection-grid">
      {received.map(item => card(item, <>
        <ActionButton label="Aceitar conexão" icon="check" variant="success" iconOnly disabled={busy} onClick={() => void run(() => acceptConnection(item.id))} />
        <ActionButton label="Recusar conexão" icon="close" variant="danger" iconOnly disabled={busy} onClick={() => setRemoval({ item, action: 'reject' })} />
      </>))}
    </div></>}
    {sent.length > 0 && <><h2 className="connection-heading">{plural(sent.length, 'pedido enviado', 'pedidos enviados')}</h2><div className="connection-grid">
      {sent.map(item => card(item, <ActionButton label="Cancelar pedido" icon="close" variant="danger" iconOnly disabled={busy} onClick={() => setRemoval({ item, action: 'cancel' })} />))}
    </div></>}
    {accepted.length > 0 && <div className="connection-grid">
      {accepted.map(item => card(item, <>
        <ActionButton label={`Ver ${people.get(other(item))?.name ?? 'pessoa'} no grafo`} icon="eye" variant="action" iconOnly onClick={() => navigate('/', { state: { personId: other(item) } })} />
        <ActionButton label={`Remover conexão com ${people.get(other(item))?.name ?? 'pessoa'}`} icon="trash" variant="danger" iconOnly disabled={busy} onClick={() => setRemoval({ item, action: 'remove' })} />
      </>))}
    </div>}
    {!connections.length && <p className="empty-profile-field">Você ainda não tem conexões. <Link to="/invitations">Envie um convite</Link> para começar.</p>}
    {removal && <ConfirmModal
      title={removal.action === 'remove'
        ? `Remover conexão com ${people.get(other(removal.item))?.name ?? 'esta pessoa'}?`
        : removal.action === 'reject'
          ? `Recusar solicitação de ${people.get(other(removal.item))?.name ?? 'esta pessoa'}?`
          : `Cancelar solicitação para ${people.get(other(removal.item))?.name ?? 'esta pessoa'}?`}
      message={removal.action === 'remove'
        ? 'Essa pessoa deixará de ser uma conexão próxima e os caminhos da sua rede podem mudar.'
        : 'A solicitação será removida da sua lista de conexões.'}
      busy={busy}
      onCancel={() => setRemoval(null)}
      onConfirm={() => void run(() => removeConnection(removal.item.id)).then(done => { if (done) setRemoval(null) })}
    />}
  </div>
}
