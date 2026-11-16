import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import ConnectionsPage from './ConnectionsPage'
import { removeConnection } from '../services/GraphService'
import { getProfileById } from '../services/ProfileService'
import type { Connection } from '../types/graph'
import type { Profile } from '../types/profile'

vi.mock('../services/GraphService', () => ({ acceptConnection: vi.fn(), removeConnection: vi.fn() }))
vi.mock('../services/ProfileService', () => ({ getProfileById: vi.fn() }))

const connection: Connection = { id: 'c1', user_a_id: 'me', user_b_id: 'ana', requested_by: 'me', status: 'accepted', created_at: '', accepted_at: '' }
const ana: Profile = { id: 'ana', name: 'Ana', type: 'aluno', course_id: 'law', course: 'Direito', field_id: '', field: '', semester: 1, bio: '', entry_year: null, entry_semester: null, class_group: '', role: '', company: '', entities: [], research_projects: [], experiences: [], entity_memberships: [], photo_url: null, photo_id: null, entity_ids: [], research_project_ids: [], experiences_completed: true }

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getProfileById).mockResolvedValue(ana)
  vi.mocked(removeConnection).mockResolvedValue(undefined)
})

it('pede confirmação antes de remover e atualiza a rede somente após sucesso', async () => {
  const onChanged = vi.fn().mockResolvedValue(undefined)
  render(<MemoryRouter><ConnectionsPage meId="me" connections={[connection]} onChanged={onChanged} onError={vi.fn()} /></MemoryRouter>)

  const remove = await screen.findByRole('button', { name: 'Remover conexão com Ana' })
  await userEvent.click(remove)
  expect(screen.getByRole('dialog', { name: 'Remover conexão com Ana?' })).toBeInTheDocument()
  expect(removeConnection).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

  await userEvent.click(remove)
  await userEvent.click(screen.getByRole('button', { name: 'Remover' }))
  await waitFor(() => expect(removeConnection).toHaveBeenCalledWith('c1'))
  expect(onChanged).toHaveBeenCalledOnce()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
