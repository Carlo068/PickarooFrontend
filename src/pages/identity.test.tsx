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
    await user.type(screen.getByLabelText('Nombre'), 'Ana Pérez')
    await user.type(screen.getByLabelText('Usuario'), 'ana_perez')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
    await user.type(screen.getByLabelText('Contraseña'), 'long-password-123')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByRole('status')).toHaveTextContent('recibirás un correo para verificar')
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
