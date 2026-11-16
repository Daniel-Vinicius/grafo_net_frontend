import { useState } from 'react'
import { Link } from 'react-router'
import ActionButton from '../components/ActionButton'
import ConfirmModal from '../components/ConfirmModal'
import EntityModal from '../components/EntityModal'
import ExperienceModal from '../components/ExperienceModal'
import Icon from '../components/Icon'
import PhotoPanel from '../components/PhotoPanel'
import { updateProfile } from '../services/ProfileService'
import { statusLabels, type Experience, type ExperienceInput, type MembershipInput, type Option, type Profile } from '../types/profile'
import { experienceTimeline, formatPeriod } from '../utils/experienceTimeline'
import { profileCompleteness } from '../utils/profileCompleteness'
import { describeProfile } from '../utils/profileText'

interface EntityRow { key: string; name: string; membership: MembershipInput | null }
type Removal =
  | { kind: 'experience'; item: Experience }
  | { kind: 'entity'; row: EntityRow }
  | { kind: 'project'; id: string; name: string }
function entityRows(profile: Profile, entities: Option[]): EntityRow[] {
  const name = (id: string) => entities.find(item => item.id === id)?.name ?? ''
  const withPeriod = new Set(profile.entity_memberships.map(item => item.entity_id))
  return [
    ...profile.entity_memberships.map(item => ({ key: item.id, name: name(item.entity_id), membership: item })),
    ...profile.entity_ids.filter(id => !withPeriod.has(id)).map(id => ({ key: id, name: name(id), membership: null })),
  ]
}
interface Props { profile: Profile; entities: Option[]; userId: string; onChanged: () => Promise<void>; onError: (error: unknown) => void }
export default function ProfilePage({ profile, entities, userId, onChanged, onError }: Props) {
  const [experience, setExperience] = useState<Experience | 'new' | null>(null)
  const [entity, setEntity] = useState<EntityRow | 'new' | null>(null)
  const [removal, setRemoval] = useState<Removal | null>(null)
  const [busy, setBusy] = useState(false)
  const completeness = profileCompleteness(profile)
  const rows = entityRows(profile, entities)
  async function saveExperiences(experiences: ExperienceInput[]) {
    await updateProfile({ experiences }); await onChanged(); setExperience(null)
  }
  // A lista é substituída por inteiro: tudo que não for enviado é apagado.
  async function saveExperience(value: ExperienceInput) {
    await saveExperiences(value.id ? profile.experiences.map(item => item.id === value.id ? { ...value, id: item.id } : item) : [...profile.experiences, value])
  }
  async function saveMemberships(entity_memberships: MembershipInput[], entity_ids: string[]) {
    await updateProfile({ entity_ids, entity_memberships }); await onChanged(); setEntity(null)
  }
  async function saveMembership(value: MembershipInput) {
    const memberships = value.id ? profile.entity_memberships.map(item => item.id === value.id ? value : item) : [...profile.entity_memberships, value]
    await saveMemberships(memberships, [...new Set([...profile.entity_ids, value.entity_id])])
  }
  async function removeEntity(row: EntityRow) {
    const memberships = profile.entity_memberships.filter(item => item.id !== row.membership?.id)
    const entityId = row.membership?.entity_id ?? row.key
    await saveMemberships(memberships, memberships.some(item => item.entity_id === entityId) ? profile.entity_ids : profile.entity_ids.filter(id => id !== entityId))
  }
  async function confirmRemoval() {
    if (!removal) return
    setBusy(true)
    try {
      if (removal.kind === 'experience') await saveExperiences(profile.experiences.filter(item => item.id !== removal.item.id))
      if (removal.kind === 'entity') await removeEntity(removal.row)
      if (removal.kind === 'project') {
        await updateProfile({ research_project_ids: profile.research_project_ids.filter(item => item !== removal.id) })
        await onChanged()
      }
      setRemoval(null)
    } catch (error) { onError(error) } finally { setBusy(false) }
  }
  const removalName = removal?.kind === 'experience' ? removal.item.title : removal?.kind === 'entity' ? removal.row.name : removal?.name
  return <div className="wide-view">
    <div className="page-heading">
      <div><p className="eyebrow">Como a rede encontra você</p><h1>Meu perfil</h1><p>Mantenha suas experiências claras para aparecer nas buscas certas.</p></div>
      <Link className="action-button is-action is-icon-only" data-tooltip="Editar perfil" aria-label="Editar perfil" to="/profile/edit"><Icon name="edit" /></Link>
    </div>
    <div className="profile-layout">
      <aside className="profile-identity">
        <PhotoPanel profileId={profile.id} name={profile.name} photoId={profile.photo_id} onChanged={onChanged} onError={onError} />
        <h2>{profile.name}</h2>
        <p>{describeProfile(profile)}</p>
        {profile.bio && <p className="preserve-lines">{profile.bio}</p>}
        <div className="profile-completeness">
          <span><b>{completeness}%</b> do perfil completo</span>
          <div role="progressbar" aria-valuenow={completeness} aria-valuemin={0} aria-valuemax={100} aria-label="Perfil completo"><i style={{ width: `${completeness}%` }} /></div>
          <small>O cadastro mínimo já permite usar o grafo. Complete aos poucos para aparecer em buscas mais específicas.</small>
        </div>
        <div className="tag-row">{profile.entities.map(item => <span className="chip" key={item.id}>{item.name}</span>)}</div>
      </aside>
      <section className="profile-details">
        <div className="detail-section">
          <div className="section-title"><div><p className="eyebrow">Trajetória</p><h2>Experiências</h2></div><ActionButton label="Adicionar experiência" icon="plus" variant="action" iconOnly onClick={() => setExperience('new')} /></div>
          {!profile.experiences.length && <p className="empty-profile-field">Nenhuma experiência adicionada ainda.</p>}
          {experienceTimeline(profile.experiences).map(group => <article className="experience-item" key={group.roles[0].id}>
            {group.roles.length > 1 && <h3>{group.organization}</h3>}
            {group.roles.length > 1 && <p className="experience-progress">{[...group.roles].reverse().map(item => item.title).join(' → ')}</p>}
            {group.roles.map(item => <div className="experience-role" key={item.id}>
              <div><h4>{item.title}</h4><span>{group.roles.length === 1 ? `${item.organization} · ` : ''}{formatPeriod(item.start_date, item.end_date)}</span>{item.description && <p className="preserve-lines">{item.description}</p>}</div>
              <ActionButton label={`Editar ${item.title}`} icon="edit" variant="neutral" iconOnly onClick={() => setExperience(item)} />
            </div>)}
          </article>)}
        </div>
        <div className="detail-section">
          <div className="section-title"><div><p className="eyebrow">Comunidades</p><h2>Entidades</h2></div><ActionButton label="Adicionar entidade" icon="plus" variant="action" iconOnly onClick={() => setEntity('new')} /></div>
          {!rows.length && <p className="empty-profile-field">Nenhuma participação informada.</p>}
          {rows.map(row => <div className="profile-row" key={row.key}>
            <div><b>{row.name}</b><small>{row.membership ? [row.membership.role, formatPeriod(row.membership.start_date, row.membership.end_date)].filter(Boolean).join(' · ') : 'Sem período informado: necessário para o vínculo de Mesma Entidade'}</small></div>
            <ActionButton label={`Editar ${row.name}`} icon="edit" variant="neutral" iconOnly onClick={() => setEntity(row)} />
          </div>)}
        </div>
        <div className="detail-section">
          <div className="section-title"><div><p className="eyebrow">Iniciação científica</p><h2>Pesquisas</h2></div><Link className="action-button is-action is-icon-only" data-tooltip="Adicionar pesquisa" aria-label="Adicionar pesquisa" to="/profile/research/new"><Icon name="plus" /></Link></div>
          {!profile.research_projects.length && <p className="empty-profile-field">Nenhuma pesquisa adicionada.</p>}
          {profile.research_projects.map(item => <div className="profile-row" key={item.id}>
            <div><b>{item.title}</b><small>{statusLabels[item.status]} · {formatPeriod(item.start_date, item.end_date)} · Orientação: {item.advisor}</small></div>
            <div className="profile-row-actions">
              {item.creator_id === userId && <Link className="action-button is-neutral is-icon-only" data-tooltip={`Editar ${item.title}`} to={`/profile/research/${item.id}/edit`} aria-label={`Editar ${item.title}`}><Icon name="edit" /></Link>}
              <ActionButton label={`Remover ${item.title}`} icon="trash" variant="danger" iconOnly disabled={busy} onClick={() => setRemoval({ kind: 'project', id: item.id, name: item.title })} />
            </div>
          </div>)}
        </div>
      </section>
    </div>
    {experience && <ExperienceModal initial={experience === 'new' ? null : experience} onClose={() => setExperience(null)} onError={onError} onSave={saveExperience}
      onRequestRemove={experience === 'new' ? null : () => { setRemoval({ kind: 'experience', item: experience }); setExperience(null) }} />}
    {entity && <EntityModal initial={entity === 'new' ? null : entity.membership ?? { entity_id: entity.key, role: '', start_date: '', end_date: null }} entities={entities.filter(item => entity !== 'new' || !profile.entity_ids.includes(item.id))} onClose={() => setEntity(null)} onError={onError} onSave={saveMembership}
      onRequestRemove={entity === 'new' ? null : () => { setRemoval({ kind: 'entity', row: entity }); setEntity(null) }} />}
    {removal && <ConfirmModal
      title={`Remover ${removalName}?`}
      message="Essa informação deixará de aparecer no seu perfil e poderá alterar os resultados e caminhos encontrados."
      busy={busy}
      onCancel={() => setRemoval(null)}
      onConfirm={() => void confirmRemoval()}
    />}
  </div>
}
