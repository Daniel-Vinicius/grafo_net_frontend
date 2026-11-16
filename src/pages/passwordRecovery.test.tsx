import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import * as auth from '../services/AuthService'
import ForgotPasswordPage from './ForgotPasswordPage'
import ResetPasswordPage from './ResetPasswordPage'

vi.mock('../services/AuthService', () => ({ requestPasswordReset: vi.fn(), resetPassword: vi.fn() }))

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(auth.requestPasswordReset).mockResolvedValue(undefined)
  vi.mocked(auth.resetPassword).mockResolvedValue(undefined)
})

it('solicita recuperação sem revelar se a conta existe', async () => {
  render(<MemoryRouter><ForgotPasswordPage /></MemoryRouter>)
  await userEvent.type(screen.getByLabelText('E-mail institucional'), 'ana@insper.edu.br')
  await userEvent.click(screen.getByRole('button', { name: 'Enviar link' }))
  expect(auth.requestPasswordReset).toHaveBeenCalledWith('ana@insper.edu.br')
  expect(await screen.findByText(/mesma confirmação para todos os e-mails/i)).toBeInTheDocument()
})

it('informa quando o link não contém token', () => {
  render(<MemoryRouter initialEntries={['/reset-password']}><ResetPasswordPage onReset={vi.fn()} /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'Link inválido' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Solicitar novo link' })).toHaveAttribute('href', '/forgot-password')
})

it('valida confirmação antes de redefinir', async () => {
  render(<MemoryRouter initialEntries={['/reset-password?token=abc']}><ResetPasswordPage onReset={vi.fn()} /></MemoryRouter>)
  await userEvent.type(screen.getByLabelText('Nova senha'), 'nova-senha-segura')
  await userEvent.type(screen.getByLabelText('Confirme a nova senha'), 'senha-diferente')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('As senhas não coincidem')
  expect(auth.resetPassword).not.toHaveBeenCalled()
})

it('redefine a senha e conclui o fluxo', async () => {
  const onReset = vi.fn()
  render(<MemoryRouter initialEntries={['/reset-password?token=token-seguro']}><ResetPasswordPage onReset={onReset} /></MemoryRouter>)
  await userEvent.type(screen.getByLabelText('Nova senha'), 'nova-senha-segura')
  await userEvent.type(screen.getByLabelText('Confirme a nova senha'), 'nova-senha-segura')
  await userEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }))
  expect(auth.resetPassword).toHaveBeenCalledWith('token-seguro', 'nova-senha-segura')
  expect(onReset).toHaveBeenCalledOnce()
})
