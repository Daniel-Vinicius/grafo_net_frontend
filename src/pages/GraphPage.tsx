import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import Icon from '../components/Icon'
import ActionButton from '../components/ActionButton'
import LoadingScreen from '../components/LoadingScreen'
import NetworkGraph, { type GraphScene } from '../components/graph/NetworkGraph'
import PersonPanel from '../components/graph/PersonPanel'
import RelationshipModal from '../components/graph/RelationshipModal'
import ResultsPanel from '../components/graph/ResultsPanel'
import SearchLoading from '../components/graph/SearchLoading'
import SmartSearch from '../components/graph/SmartSearch'
import { getGraph, searchProfiles } from '../services/GraphService'
import type { Connection, Graph, GraphEdge, SearchPath, SearchResult } from '../types/graph'
import type { Profile } from '../types/profile'
import { friendsLayout, pathLayout, ringLayout } from '../utils/graphLayout'
import { describePath } from '../utils/profileText'

function networkScene(graph: Graph, meId: string): GraphScene {
  const friends = graph.edges.map(edge => edge.source === meId ? edge.target : edge.source)
  return {
    nodes: graph.nodes,
    links: graph.edges.map(edge => ({ edge, from: edge.source, to: edge.target, path: false })),
    positions: ringLayout(meId, friends),
    faded: new Set(),
  }
}
function pathScene(path: SearchPath, graph: Graph, meId: string, people: Map<string, Profile>, edges: Map<string, GraphEdge>): GraphScene {
  const friendEdges = graph.edges.filter(edge => !path.user_ids.includes(edge.source) || !path.user_ids.includes(edge.target))
  const friends = friendEdges.map(edge => edge.source === meId ? edge.target : edge.source)
  return {
    nodes: [...friends, ...path.user_ids].flatMap(id => people.get(id) ?? []),
    links: [
      ...friendEdges.map(edge => ({ edge, from: edge.source, to: edge.target, path: false })),
      // A aresta tem ordem canônica; quem indica o sentido percorrido é o passo.
      ...path.steps.flatMap(step => {
        const edge = edges.get(step.edge_id)
        return edge ? [{ edge, from: step.source, to: step.target, path: true }] : []
      }),
    ],
    positions: new Map([...friendsLayout(friends), ...pathLayout(path.user_ids)]),
    faded: new Set(friends),
  }
}
interface Props { profileId: string; connections: Connection[]; onConnectionsChanged: () => Promise<void>; onError: (error: unknown) => void }
export default function GraphPage({ profileId, connections, onConnectionsChanged, onError }: Props) {
  const location = useLocation()
  const [graph, setGraph] = useState<Graph | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [search, setSearch] = useState<SearchResult | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>((location.state as { personId?: string } | null)?.personId ?? null)
  const [searching, setSearching] = useState(false)
  const [notice, setNotice] = useState('')
  const [guide, setGuide] = useState(false)
  const searchRun = useRef(0)
  useEffect(() => {
    let active = true
    getGraph().then(next => { if (active) setGraph(next) }).catch(error => {
      if (active) { setFailed(true); onError(error) }
    })
    return () => { active = false }
  }, [attempt, onError])
  const people = useMemo(() => new Map([...(search?.graph.nodes ?? []), ...(graph?.nodes ?? [])].map(node => [node.id, node])), [graph, search])
  const edges = useMemo(() => new Map((search?.graph.edges ?? []).map(edge => [edge.id, edge])), [search])
  const activeHit = search?.results.find(hit => hit.profile_id === activeId) ?? null
  const path = activeHit?.path ?? null
  const scene = useMemo(() => {
    if (!graph) return null
    return path ? pathScene(path, graph, profileId, people, edges) : networkScene(graph, profileId)
  }, [path, people, edges, graph, profileId])
  const closeGuide = useCallback(() => setGuide(false), [])

  function clearSearch() { searchRun.current += 1; setSearching(false); setSearch(null); setActiveId(null); setSelectedId(null) }
  function pick(id: string) { setActiveId(id); setSelectedId(id) }
  async function runSearch(query: string, limit: number) {
    if (!query.trim()) { setNotice('Descreva quem você quer encontrar.'); return }
    const run = ++searchRun.current
    setNotice(''); setSearching(true)
    try {
      const next = await searchProfiles(query.trim(), limit)
      if (run !== searchRun.current) return
      const first = next.results[0]?.profile_id ?? null
      setSearch(next); setActiveId(first); setSelectedId(first)
    } catch (error) {
      if (run === searchRun.current) onError(error)
    } finally {
      if (run === searchRun.current) setSearching(false)
    }
  }
  if (!graph) {
    if (!failed) return <div className="graph-view graph-loading"><LoadingScreen message="Montando sua rede..." /></div>
    return <section className="content-card"><div className="form-actions"><ActionButton label="Tentar novamente" icon="arrowRight" variant="action" onClick={() => { setFailed(false); setAttempt(value => value + 1) }} /></div></section>
  }

  const friendCount = graph.edges.length
  const isFriend = (id: string) => graph.edges.some(edge => edge.source === id || edge.target === id)
  const selected = selectedId ? people.get(selectedId) ?? null : null
  const selectedHit = search?.results.find(hit => hit.profile_id === selectedId) ?? null
  const relation = !selected ? '' : selected.id === profileId ? 'Você' : selectedHit?.cost ? describePath(selectedHit.cost, ['contextual', 'contextuais']) : isFriend(selected.id) ? 'Conexão Próxima' : ''
  return <div className="graph-view">
    <div className="page-heading">
      <div>
        <p className="eyebrow">Sua rede de confiança</p>
        <h1>Encontre o caminho, não só a pessoa.</h1>
        <p>Comece pelas suas conexões próximas ou descreva quem você procura.</p>
      </div>
    </div>
    <SmartSearch
      busy={searching}
      onSearch={(query, limit) => void runSearch(query, limit)}
    />
    {notice && <p className="search-notice" role="status">{notice}</p>}
    <button className="info-button" type="button" onClick={() => setGuide(true)}><Icon name="info" /><span>Como os vínculos funcionam</span></button>
    <div className="network-workspace">
      <section className="graph-surface" aria-label="Grafo de conexões">
        <div className="graph-stage">
          {searching && <SearchLoading />}
          {!searching && search && <ResultsPanel search={search} people={people} activeId={activeId} onPick={pick} onClose={clearSearch} />}
          {scene && <NetworkGraph key={path ? activeId : 'network'} scene={scene} meId={profileId} selectedId={selectedId} onSelect={setSelectedId} />}
          {!path && !friendCount && <p className="graph-empty">Quando alguém aceitar seu convite, a conexão aparece aqui.</p>}
          <div className="graph-hint"><span>Arraste para explorar</span><span>•</span><span>Selecione um perfil</span></div>
        </div>
      </section>
      <PersonPanel connections={connections} onConnectionsChanged={onConnectionsChanged} onError={onError} person={selected} relation={relation} approximate={!!selectedHit} path={selectedHit?.path ?? null} noPath={!!selectedHit && !selectedHit.path} meId={profileId} people={people} edges={edges} onClose={() => setSelectedId(null)} />
    </div>
    {guide && <RelationshipModal onClose={closeGuide} />}
  </div>
}
