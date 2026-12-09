import { screen, waitFor } from '@testing-library/react'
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
    expect(screen.getByRole('presentation')).toHaveAttribute('src', '/pickaroo-wordmark.png')
    await user.type(screen.getByLabelText('Nombre'), 'Ana Pérez')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
    await user.type(screen.getByLabelText('Contraseña'), 'long-password-123')
    await user.type(screen.getByLabelText('Confirma la contraseña'), 'long-password-123')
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

describe('register page (PIC-153)', () => {
  const fill = async (user: ReturnType<typeof userEvent.setup>, password = 'long-password-123', confirm = password) => {
    await user.type(screen.getByLabelText('Nombre'), 'Ana Pérez')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
    await user.type(screen.getByLabelText('Contraseña'), password)
    await user.type(screen.getByLabelText('Confirma la contraseña'), confirm)
  }

  it('validates in the app: translated messages, aria-invalid, aria-describedby and focus on the first invalid field', async () => {
    const user = userEvent.setup()
    renderApp('/registro')
    await user.type(screen.getByLabelText('Correo electrónico'), 'no-es-correo')
    await user.type(screen.getByLabelText('Contraseña'), 'corta')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    const name = screen.getByLabelText('Nombre')
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(name).toHaveFocus()
    expect(name).toHaveAccessibleDescription('El nombre es demasiado corto.')
    expect(screen.getByLabelText('Correo electrónico')).toHaveAccessibleDescription('Escribe un correo electrónico válido.')
    const password = screen.getByLabelText('Contraseña')
    expect(password).toHaveAttribute('aria-invalid', 'true')
    expect(password).toHaveAccessibleDescription('Usa de 10 a 1024 caracteres. Usa al menos 10 caracteres.')
    expect(screen.getByLabelText('Confirma la contraseña')).toHaveAccessibleDescription('Las contraseñas no coinciden.')
  })

  it('rejects a confirmation that does not match without calling the API', async () => {
    let calls = 0
    server.use(gateway.mutation('RegisterCustomer', () => { calls++; return HttpResponse.json({ data: { registerCustomer: { accepted: true } } }) }))
    const user = userEvent.setup()
    renderApp('/registro')
    await fill(user, 'long-password-123', 'long-password-124')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(screen.getByLabelText('Confirma la contraseña')).toHaveFocus()
    expect(screen.getByText('Las contraseñas no coinciden.')).toBeInTheDocument()
    expect(calls).toBe(0)
  })

  it('shows and hides the password with an accessible toggle', async () => {
    const user = userEvent.setup()
    renderApp('/registro')
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password')
    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text')
    const toggle = screen.getByRole('button', { name: 'Mostrar contraseña' })
    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(toggle).toHaveAttribute('aria-controls', 'register-password register-confirm')
    expect(screen.getByLabelText('Confirma la contraseña')).toHaveAttribute('type', 'text')
  })

  it.each([
    ['INVALID_NAME', 'El nombre es demasiado corto.'],
    ['INVALID_EMAIL', 'Escribe un correo electrónico válido.'],
    ['WEAK_PASSWORD', 'Esa contraseña es demasiado débil. Elige una más difícil de adivinar.'],
    ['PASSWORD_TOO_SHORT', 'La contraseña debe tener al menos 10 caracteres.'],
    ['PASSWORD_TOO_LONG', 'La contraseña debe tener 1024 caracteres o menos.'],
    ['RATE_LIMITED', 'Demasiados intentos. Espera un momento y vuelve a intentarlo.'],
    ['SERVICE_UNAVAILABLE', 'El servicio no está disponible por ahora. Intenta de nuevo en unos minutos.'],
    ['SOMETHING_NEW', 'Algo salió mal. Intenta de nuevo.'],
  ])('translates the API error %s and never shows its message', async (code, text) => {
    const extensions = { minLength: 10, maxLength: 1024 }
    server.use(gateway.mutation('RegisterCustomer', () => HttpResponse.json({ errors: [{ message: 'Mensaje interno del API', extensions: { code, ...extensions } }] })))
    const user = userEvent.setup()
    renderApp('/registro')
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(screen.queryByText(/Mensaje interno/)).not.toBeInTheDocument()
  })

  it('shows the network error translated', async () => {
    server.use(gateway.mutation('RegisterCustomer', () => HttpResponse.error()))
    const user = userEvent.setup()
    renderApp('/registro')
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectar con el servidor')
  })

  it('shows the check-your-email state outside the form, focuses it, and resends with translated feedback', async () => {
    server.use(
      gateway.mutation('RegisterCustomer', () => HttpResponse.json({ data: { registerCustomer: { accepted: true } } })),
      gateway.mutation('ResendCustomerVerification', ({ variables }) => {
        expect(variables.email).toBe('ana@example.test')
        return HttpResponse.json({ data: { resendCustomerVerification: true } })
      }),
    )
    const user = userEvent.setup()
    renderApp('/registro')
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(await screen.findByRole('heading', { name: 'Revisa tu correo' })).toBeInTheDocument()
    const status = screen.getByRole('status')
    expect(status).toHaveFocus()
    expect(status).toHaveTextContent('correo no deseado')
    expect(status.closest('form')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Reenviar correo de verificación' }))
    expect(await screen.findByText('Si hay una cuenta pendiente con ese correo, se enviará otro enlace.')).toBeInTheDocument()
  })

  it('translates a resend failure', async () => {
    server.use(
      gateway.mutation('RegisterCustomer', () => HttpResponse.json({ data: { registerCustomer: { accepted: true } } })),
      gateway.mutation('ResendCustomerVerification', () => HttpResponse.json({ errors: [{ message: 'x', extensions: { code: 'RATE_LIMITED' } }] })),
    )
    const user = userEvent.setup()
    renderApp('/registro')
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    await user.click(await screen.findByRole('button', { name: 'Reenviar correo de verificación' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos')
  })

  it('has a language switcher and a per-page title, and /register redirects to /registro', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/register')
    expect(screen.getByTestId('location')).toHaveTextContent('/registro')
    expect(document.title).toBe('Pickaroo | Crear cuenta')
    await user.click(screen.getByRole('button', { name: 'EN' }))
    expect(document.title).toBe('Pickaroo | Create account')
    expect(screen.getByRole('heading', { name: 'Create your Pickaroo account' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/registro')
  })
})

describe('login with an unverified email (PIC-153)', () => {
  const submitLogin = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
    await user.type(screen.getByLabelText('Contraseña'), 'long-password-123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
  }
  const unverified = gateway.mutation('Login', () => HttpResponse.json({ errors: [{ message: 'Mensaje interno', extensions: { code: 'EMAIL_NOT_VERIFIED' } }] }))

  it('explains the problem and resends the verification email', async () => {
    server.use(unverified, gateway.mutation('ResendCustomerVerification', ({ variables }) => {
      expect(variables.email).toBe('ana@example.test')
      return HttpResponse.json({ data: { resendCustomerVerification: true } })
    }))
    const user = userEvent.setup()
    renderApp('/login')
    await submitLogin(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Verifica tu correo antes de iniciar sesión')
    expect(screen.queryByText(/Mensaje interno/)).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reenviar correo de verificación' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Si hay una cuenta pendiente')
  })

  it('shows a translated error when the resend fails', async () => {
    server.use(unverified, gateway.mutation('ResendCustomerVerification', () => HttpResponse.json({ errors: [{ message: 'x', extensions: { code: 'EMAIL_DELIVERY_UNAVAILABLE' } }] })))
    const user = userEvent.setup()
    renderApp('/login')
    await submitLogin(user)
    await user.click(await screen.findByRole('button', { name: 'Reenviar correo de verificación' }))
    await waitFor(() => expect(screen.getAllByRole('alert')).toHaveLength(2))
    expect(screen.getByText('No pudimos enviar el correo. Intenta reenviarlo más tarde.')).toBeInTheDocument()
  })

  it('offers no resend for other login errors', async () => {
    server.use(gateway.mutation('Login', () => HttpResponse.json({ errors: [{ message: 'x', extensions: { code: 'INVALID_CREDENTIALS' } }] })))
    const user = userEvent.setup()
    renderApp('/login')
    await submitLogin(user)
    await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: 'Reenviar correo de verificación' })).not.toBeInTheDocument()
  })
})

describe('register and login review fixes (PIC-153)', () => {

  it('clears a field error and aria-invalid when that field is edited, and keeps per-field errors out of live regions', async () => {
    const user = userEvent.setup()
    renderApp('/registro')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    const name = screen.getByLabelText('Nombre')
    expect(name).toHaveAttribute('aria-invalid', 'true')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await user.type(name, 'A')
    expect(name).not.toHaveAttribute('aria-invalid')
    expect(name).not.toHaveAttribute('aria-describedby')
    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute('aria-invalid', 'true')
  })

  it('focuses the password field after an API error', async () => {
    server.use(gateway.mutation('RegisterCustomer', () => HttpResponse.json({ errors: [{ message: 'x', extensions: { code: 'WEAK_PASSWORD' } }] })))
    const user = userEvent.setup()
    renderApp('/registro')
    await user.type(screen.getByLabelText('Nombre'), 'Ana Pérez')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
    await user.type(screen.getByLabelText('Contraseña'), 'long-password-123')
    await user.type(screen.getByLabelText('Confirma la contraseña'), 'long-password-123')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    await screen.findByRole('alert')
    expect(screen.getByLabelText('Contraseña')).toHaveFocus()
  })

  it('disables submit while submitting, then resends the trimmed email with a sending state and no stale success text', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>(resolve => { release = resolve })
    let resends = 0
    // Each email stays "sending" until the test lets its answer go.
    let finishSending: () => void = () => {}
    const holdAnswer = () => new Promise<void>(resolve => { finishSending = resolve })
    let sending = holdAnswer()
    server.use(
      gateway.mutation('RegisterCustomer', async () => { await gate; return HttpResponse.json({ data: { registerCustomer: { accepted: true } } }) }),
      gateway.mutation('ResendCustomerVerification', async ({ variables }) => {
        resends++
        expect(variables.email).toBe('ana@example.test')
        await sending
        return HttpResponse.json({ data: { resendCustomerVerification: true } })
      }),
    )
    const user = userEvent.setup()
    renderApp('/registro')
    await user.type(screen.getByLabelText('Nombre'), 'Ana Pérez')
    await user.type(screen.getByLabelText('Correo electrónico'), '  ana@example.test  ')
    await user.type(screen.getByLabelText('Contraseña'), 'long-password-123')
    await user.type(screen.getByLabelText('Confirma la contraseña'), 'long-password-123')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))
    expect(screen.getByRole('button', { name: 'Crear cuenta' })).toBeDisabled()
    release()
    const resend = await screen.findByRole('button', { name: 'Reenviar correo de verificación' })
    await user.click(resend)
    expect(screen.getByRole('button', { name: 'Reenviando…' })).toBeDisabled()
    finishSending()
    expect(await screen.findByText('Si hay una cuenta pendiente con ese correo, se enviará otro enlace.')).toBeInTheDocument()
    sending = holdAnswer()
    await user.click(screen.getByRole('button', { name: 'Reenviar correo de verificación' }))
    expect(screen.queryByText('Si hay una cuenta pendiente con ese correo, se enviará otro enlace.')).not.toBeInTheDocument()
    finishSending()
    await screen.findByText('Si hay una cuenta pendiente con ese correo, se enviará otro enlace.')
    expect(resends).toBe(2)
  })

  it('login: sends the trimmed email once while sending (aria-disabled keeps focus) and resets the resend UI on a new attempt', async () => {
    let resends = 0
    let finishSending: () => void = () => {}
    const sending = new Promise<void>(resolve => { finishSending = resolve })
    server.use(
      gateway.mutation('Login', () => HttpResponse.json({ errors: [{ message: 'x', extensions: { code: 'EMAIL_NOT_VERIFIED' } }] })),
      gateway.mutation('ResendCustomerVerification', async ({ variables }) => {
        resends++
        expect(variables.email).toBe('ana@example.test')
        await sending
        return HttpResponse.json({ data: { resendCustomerVerification: true } })
      }),
    )
    const user = userEvent.setup()
    renderApp('/login')
    await user.type(screen.getByLabelText('Correo electrónico'), ' ana@example.test ')
    await user.type(screen.getByLabelText('Contraseña'), 'long-password-123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    const resend = await screen.findByRole('button', { name: 'Reenviar correo de verificación' })
    await user.click(resend)
    const sendingButton = screen.getByRole('button', { name: 'Reenviando…' })
    expect(sendingButton).toHaveAttribute('aria-disabled', 'true')
    expect(sendingButton).not.toBeDisabled()
    await user.click(sendingButton)
    finishSending()
    expect(await screen.findByRole('status')).toHaveTextContent('Si hay una cuenta pendiente')
    expect(resends).toBe(1)
    await user.type(screen.getByLabelText('Contraseña'), 'long-password-123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    await screen.findByRole('button', { name: 'Reenviar correo de verificación' })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('fields check themselves (PIC-173)', () => {
  it('login: says what is wrong when a field is left and clears it on editing', async () => {
    const user = userEvent.setup()
    renderApp('/login')
    const email = screen.getByLabelText('Correo electrónico')
    await user.type(email, 'ana')
    expect(email).not.toHaveAttribute('aria-invalid')
    await user.tab()
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Escribe un correo electrónico válido.')
    await user.type(email, '@example.test')
    expect(email).not.toHaveAttribute('aria-invalid')
    expect(email).not.toHaveAccessibleDescription()
  })

  it('login: sending it incomplete goes to the first problem and calls nothing', async () => {
    let calls = 0
    server.use(gateway.mutation('Login', () => { calls++; return HttpResponse.json({ data: {} }) }))
    const user = userEvent.setup()
    renderApp('/login')
    const submit = screen.getByRole('button', { name: 'Entrar' })
    expect(submit).toBeEnabled()
    await user.click(submit)
    expect(screen.getByLabelText('Correo electrónico')).toHaveFocus()
    expect(screen.getByLabelText('Correo electrónico')).toHaveAccessibleDescription('Escribe tu correo electrónico.')
    expect(screen.getByLabelText('Contraseña')).toHaveAccessibleDescription('Escribe tu contraseña.')
    await user.type(screen.getByLabelText('Correo electrónico'), 'ana@example.test')
    await user.click(submit)
    expect(screen.getByLabelText('Contraseña')).toHaveFocus()
    expect(calls).toBe(0)
  })

  it('recovery: the same for the email and for the new password', async () => {
    const user = userEvent.setup()
    const { unmount } = renderApp('/password-recovery')
    await user.click(screen.getByRole('button', { name: 'Enviar enlace de recuperación' }))
    expect(screen.getByLabelText('Correo electrónico')).toHaveFocus()
    expect(screen.getByLabelText('Correo electrónico')).toHaveAttribute('aria-invalid', 'true')
    unmount()

    window.history.replaceState(null, '', '/#token=one-time-token')
    renderApp('/reset-password')
    await user.type(screen.getByLabelText('Contraseña nueva'), 'corta')
    await user.tab()
    expect(screen.getByLabelText('Contraseña nueva')).toHaveAccessibleDescription('Usa al menos 10 caracteres.')
    await user.type(screen.getByLabelText('Contraseña nueva'), '-pero-ya-no')
    await user.type(screen.getByLabelText('Confirma la contraseña nueva'), 'otra')
    await user.click(screen.getByRole('button', { name: 'Actualizar contraseña' }))
    expect(screen.getByLabelText('Confirma la contraseña nueva')).toHaveFocus()
    expect(screen.getByLabelText('Confirma la contraseña nueva')).toHaveAccessibleDescription('Las contraseñas no coinciden.')
  })
})
