import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { gateway } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'

describe('shared customer identity', () => {
  it('registers through the shared API and tells the customer to verify email', async () => {
    server.use(gateway.mutation('RegisterCustomer', () => HttpResponse.json({ data: { registerCustomer: { accepted: true } } })))
    const user = userEvent.setup()
    renderApp('/registro')
    expect(screen.getByRole('link', { name: 'Pickaroo' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('presentation')).toHaveAttribute('src', '/pickaroo-auth-logo.png')
    await user.type(screen.getByLabelText('Nombre'), 'Ana Pérez')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
    await user.type(screen.getByLabelText('Contraseña'), 'long-password-123')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Si se puede crear una cuenta para este correo')
  })

  it('requests recovery with a neutral confirmation', async () => {
    server.use(gateway.mutation('RequestPasswordRecovery', ({ variables }) => {
      expect(variables.email).toBe('ana@example.test')
      return HttpResponse.json({ data: { requestPasswordRecovery: { accepted: true } } })
    }))
    const user = userEvent.setup()
    renderApp('/password-recovery')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
    await user.click(screen.getByRole('button', { name: 'Enviar enlace de recuperación' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Si una cuenta Pickaroo puede recibir un enlace')
  })

  it('reads the reset token from the URL fragment, removes it from the address, and resets through the API', async () => {
    window.history.replaceState(null, '', '/#token=one-time-token')
    server.use(gateway.mutation('ResetPassword', ({ variables }) => {
      expect(variables.token).toBe('one-time-token')
      expect(variables.newPassword).toBe('new-secure-password')
      return HttpResponse.json({ data: { resetPassword: true } })
    }))
    const user = userEvent.setup()
    renderApp('/reset-password')
    expect(window.location.hash).toBe('')
    await user.type(screen.getByLabelText('Contraseña nueva'), 'new-secure-password')
    await user.type(screen.getByLabelText('Confirma la contraseña nueva'), 'new-secure-password')
    await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Tu contraseña se actualizó')
  })

  it('does not treat a rejected reset token as a successful password change', async () => {
    window.history.replaceState(null, '', '/#token=expired-token')
    server.use(gateway.mutation('ResetPassword', () => HttpResponse.json({ data: { resetPassword: false } })))
    const user = userEvent.setup()
    renderApp('/reset-password')
    await user.type(screen.getByLabelText('Contraseña nueva'), 'new-secure-password')
    await user.type(screen.getByLabelText('Confirma la contraseña nueva'), 'new-secure-password')
    await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('El enlace de recuperación no es válido o venció')
  })

  it('confirms an email token with the API', async () => {
    server.use(gateway.mutation('VerifyCustomerEmail', ({ variables }) => {
      expect(variables.token).toBe('one-time-token')
      return HttpResponse.json({ data: { verifyCustomerEmail: true } })
    }))
    renderApp('/verify-email?token=one-time-token')
    expect(await screen.findByText('Correo verificado. Ya puedes iniciar sesión.')).toBeInTheDocument()
  })
})
