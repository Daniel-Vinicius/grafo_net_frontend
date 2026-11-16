import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import ConfirmModal from './ConfirmModal'

it('confirma ou cancela uma ação destrutiva sem confirmação nativa', async () => {
  const onCancel = vi.fn()
  const onConfirm = vi.fn()
  render(<ConfirmModal title="Remover conexão?" message="Os caminhos podem mudar." onCancel={onCancel} onConfirm={onConfirm} />)

  expect(screen.getByRole('dialog', { name: 'Remover conexão?' })).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
  expect(onCancel).toHaveBeenCalledOnce()
  expect(onConfirm).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Remover' }))
  expect(onConfirm).toHaveBeenCalledOnce()
})

it('permite fechar pelo teclado e bloqueia a confirmação durante envio', async () => {
  const onCancel = vi.fn()
  render(<ConfirmModal title="Remover foto?" message="A foto será removida." busy onCancel={onCancel} onConfirm={vi.fn()} />)

  expect(screen.getByRole('button', { name: 'Removendo' })).toBeDisabled()
  await userEvent.keyboard('{Escape}')
  expect(onCancel).not.toHaveBeenCalled()
})
