import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { describe, expect, it, vi } from 'vitest'
import { getRefreshToken, getToken } from '../auth/tokenStorage'
import i18n from '../i18n'
import { errorResponse, loginHandler, loginPayload, logoutHandler, sessionHandler, staffUser, storeSession } from '../test/auth'
import { catalogHandlers, gateway } from '../test/fixtures'
import { renderApp } from '../test/render'
import { server } from '../test/server'

const TOKEN = 'invite-token-123'
const PASSWORD = 'long-password-123'

function preview(overrides: Record<string, unknown> = {}) {
  return {
    __typename: 'StoreInvitationPreview', kind: 'EMPLOYEE', role: 'STAFF', email: 'nuevo@example.test', name: 'Nora Gómez', tradeName: 'Verduras Lupita',
    stores: [{ __typename: 'StoreInvitationStore', id: 's1', name: 'Centro' }, { __typename: 'StoreInvitationStore', id: 's2', name: 'Norte' }],
    accountExists: false, privacyNoticeRequired: false, privacyNoticeVersion: null, expiresAt: '2027-01-01T00:00:00.000Z', ...overrides,
  }
}
const previewHandler = (overrides: Record<string, unknown> = {}) =>
  gateway.query('StoreInvitation', () => HttpResponse.json({ data: { storeInvitation: preview(overrides) } }))
const previewError = (code: string, extensions: Record<string, unknown> = {}) => gateway.query('StoreInvitation', () => errorResponse(code, extensions))
const acceptError = (code: string, extensions: Record<string, unknown> = {}) => gateway.mutation('AcceptStoreInvitation', () => errorResponse(code, extensions))

describe('invitation page: new account', () => {
  it('shows the stores and role, accepts with name and password, stores the new session and opens the dashboard', async () => {
    let variables: Record<string, unknown> | undefined
    let queryAuth: string | null = 'unset'
    server.use(
      gateway.query('StoreInvitation', ({ request, variables: v }) => {
        expect(v.token).toBe(TOKEN)
        queryAuth = request.headers.get('authorization')
        return HttpResponse.json({ data: { storeInvitation: preview() } })
      }),
      gateway.mutation('AcceptStoreInvitation', ({ variables: v }) => {
        variables = v
        return HttpResponse.json({ data: { acceptStoreInvitation: loginPayload('staff') } })
      }),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await screen.findByLabelText('Contraseña')
    expect(screen.getByRole('heading', { name: 'Te invitaron a Pickaroo' })).toBeInTheDocument()
    expect(screen.getByText('Verduras Lupita')).toBeInTheDocument()
    expect(screen.getByText('Centro')).toBeInTheDocument()
    expect(screen.getByText('Norte')).toBeInTheDocument()
    expect(screen.getByText('Personal de sucursal')).toBeInTheDocument()
    expect(screen.getByLabelText('Nombre')).toHaveValue('Nora Gómez')
    const email = screen.getByLabelText('Correo de la invitación')
    expect(email).toHaveValue('nuevo@example.test')
    expect(email).toHaveAttribute('readonly')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(queryAuth).toBeNull()

    await user.clear(screen.getByLabelText('Nombre'))
    await user.type(screen.getByLabelText('Nombre'), '  Nora Pérez ')
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))

    expect(await screen.findByText('Panel de Pickaroo')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/app$/)
    expect(variables).toEqual({ input: { token: TOKEN, name: 'Nora Pérez', password: PASSWORD } })
    expect(getToken()).toBe('token-staff')
    expect(getRefreshToken()).toBe('refresh-staff')
    const stored = JSON.stringify({ ...window.localStorage, ...window.sessionStorage })
    expect(stored).not.toContain(PASSWORD)
    expect(stored).not.toContain(TOKEN)
  })

  it('never sends a stored session to the public operations and replaces it with the new one', async () => {
    storeSession()
    const seen: Array<string | null> = []
    server.use(
      sessionHandler('customer'),
      gateway.query('StoreInvitation', ({ request }) => {
        seen.push(request.headers.get('authorization'))
        return HttpResponse.json({ data: { storeInvitation: preview() } })
      }),
      gateway.mutation('AcceptStoreInvitation', ({ request }) => {
        seen.push(request.headers.get('authorization'))
        return HttpResponse.json({ data: { acceptStoreInvitation: loginPayload('owner') } })
      }),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await screen.findByLabelText('Contraseña')
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    await waitFor(() => expect(getToken()).toBe('token-owner'))
    expect(getRefreshToken()).toBe('refresh-owner')
    expect(seen).toEqual([null, null])
  })

  it('shows and hides the password like the register page', async () => {
    server.use(previewHandler())
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await screen.findByLabelText('Contraseña')
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'password')
    expect(screen.getByText('Usa de 10 a 1024 caracteres.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('type', 'text')
    expect(screen.getByLabelText('Confirma la contraseña')).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: 'Mostrar contraseña' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('validates in the app without calling the API', async () => {
    let calls = 0
    server.use(previewHandler({ name: null }), gateway.mutation('AcceptStoreInvitation', () => { calls++; return errorResponse('INTERNAL_SERVER_ERROR') }))
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await screen.findByLabelText('Nombre')
    expect(screen.getByLabelText('Nombre')).toHaveValue('')
    await user.type(screen.getByLabelText('Contraseña'), 'corta')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(screen.getByLabelText('Nombre')).toHaveFocus()
    expect(screen.getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription('Escribe tu nombre.')
    expect(screen.getByLabelText('Contraseña')).toHaveAccessibleDescription('Usa de 10 a 1024 caracteres. Usa al menos 10 caracteres.')
    expect(screen.getByLabelText('Confirma la contraseña')).toHaveAccessibleDescription('Las contraseñas no coinciden.')
    await user.type(screen.getByLabelText('Nombre'), 'x'.repeat(121))
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(screen.getByLabelText('Nombre')).toHaveAccessibleDescription('El nombre debe tener 120 caracteres o menos.')
    expect(calls).toBe(0)
  })

  it('asks for the privacy notice when required and sends the version it was shown', async () => {
    let variables: Record<string, unknown> | undefined
    server.use(
      previewHandler({ privacyNoticeRequired: true, privacyNoticeVersion: '2026-01' }),
      gateway.mutation('AcceptStoreInvitation', ({ variables: v }) => { variables = v; return HttpResponse.json({ data: { acceptStoreInvitation: loginPayload('staff') } }) }),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    const checkbox = await screen.findByRole('checkbox', { name: /Leí y acepto el aviso de privacidad/ })
    expect(screen.getByText('Versión 2026-01')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '(leer el texto)' })).toHaveAttribute('href', '/legal/privacy-notice')
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(variables).toBeUndefined()
    expect(checkbox).toHaveFocus()
    expect(checkbox).toHaveAccessibleDescription('Acepta el aviso de privacidad para continuar.')
    await user.click(checkbox)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    await screen.findByText('Panel de Pickaroo')
    expect(variables).toEqual({ input: { token: TOKEN, name: 'Nora Gómez', password: PASSWORD, privacyNotice: { accepted: true, version: '2026-01' } } })
  })

  it('shows the API field violations on the name and the privacy notice', async () => {
    server.use(
      previewHandler({ privacyNoticeRequired: true, privacyNoticeVersion: '2026-01' }),
      acceptError('VALIDATION_ERROR', { field: 'name', violations: [{ field: 'name', rule: 'TOO_LONG' }, { field: 'privacyNotice', rule: 'REQUIRED' }] }),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.click(await screen.findByRole('checkbox'))
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(await screen.findByText('El nombre debe tener 120 caracteres o menos.')).toBeInTheDocument()
    expect(screen.getByText('Acepta el aviso de privacidad para continuar.')).toBeInTheDocument()
    expect(screen.getByLabelText('Contraseña')).toHaveValue('')
    expect(screen.getByText('Vuelve a escribir tu contraseña y su confirmación para intentarlo de nuevo.')).toBeInTheDocument()
    expect(screen.queryByText('Mensaje interno del API')).not.toBeInTheDocument()
  })

  it.each([
    ['PASSWORD_TOO_SHORT', { minLength: 10 }, 'La contraseña debe tener al menos 10 caracteres.'],
    ['PASSWORD_TOO_LONG', { maxLength: 1024 }, 'La contraseña debe tener 1024 caracteres o menos.'],
    ['RATE_LIMITED', { retryAfterSeconds: 60 }, 'Demasiados intentos. Espera un momento y vuelve a intentarlo.'],
    ['SERVICE_UNAVAILABLE', {}, 'El servicio no está disponible por ahora. Intenta de nuevo en unos minutos.'],
    ['VALIDATION_ERROR', {}, 'Revisa los datos que escribiste e intenta de nuevo.'],
    ['INVITATION_STORE_OWNER_CHANGED', { storeId: 's1' }, 'La sucursal de esta invitación ya tiene otro propietario. Pide a un administrador de Pickaroo que lo resuelva.'],
    ['INVITATION_ROLE_CONFLICT', { currentRole: 'ADMIN', role: 'STAFF' }, 'Tu cuenta ya tiene el rol Administrador y esta invitación es para Personal de sucursal. Pide ayuda a tu propietario de tienda o a Pickaroo.'],
    ['INVITATION_ROLE_CONFLICT', { currentRole: 'CUSTOMER', role: 'OWNER' }, 'Tu cuenta ya tiene el rol Cliente y esta invitación es para Propietario.'],
    ['INVITATION_ROLE_CONFLICT', { currentRole: 'SOMETHING_NEW', role: 'OWNER' }, 'Tu cuenta ya tiene el rol otro rol y esta invitación es para Propietario.'],
    ['INVITATION_ROLE_CONFLICT', { currentRole: 'MANAGER', role: 'DELIVERY' }, 'Tu cuenta ya tiene el rol Gerente y esta invitación es para Repartidor. Pide ayuda a tu propietario de tienda o a Pickaroo.'],
  ])('translates %s by its code and lets the user retry', async (code, extensions, text) => {
    server.use(previewHandler(), acceptError(code, extensions))
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.type(await screen.findByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(text)
    expect(screen.queryByText('Mensaje interno del API')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Crear cuenta y aceptar' })).toBeEnabled()
    expect(getToken()).toBeNull()
  })

  it('switches to the expired screen when the invitation ends while the form is open', async () => {
    server.use(previewHandler(), acceptError('INVITATION_EXPIRED'))
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.type(await screen.findByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(await screen.findByRole('heading', { name: 'La invitación venció' })).toBeInTheDocument()
  })

  it('loads the preview again when an account appeared for the e-mail meanwhile', async () => {
    let previews = 0
    server.use(
      gateway.query('StoreInvitation', () => {
        previews++
        return HttpResponse.json({ data: { storeInvitation: preview({ accountExists: previews > 1 }) } })
      }),
      acceptError('INVITATION_ACCOUNT_EXISTS'),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.type(await screen.findByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(await screen.findByText(/ya tiene una cuenta de Pickaroo/)).toBeInTheDocument()
  })

  it('loads the preview again when the privacy notice version changed, keeping the user on the form', async () => {
    let previews = 0
    server.use(
      gateway.query('StoreInvitation', () => {
        previews++
        return HttpResponse.json({ data: { storeInvitation: preview({ privacyNoticeRequired: true, privacyNoticeVersion: previews > 1 ? '2026-02' : '2026-01' }) } })
      }),
      acceptError('VALIDATION_ERROR', { field: 'privacyNotice', violations: [{ field: 'privacyNotice', rule: 'LEGAL_VERSION_MISMATCH' }] }),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.click(await screen.findByRole('checkbox'))
    await user.type(screen.getByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(await screen.findByText('Versión 2026-02')).toBeInTheDocument()
    expect(previews).toBe(2)
    expect(screen.getByRole('checkbox')).not.toBeChecked()
  })

  it('disables the form while submitting and returns focus to the password after a failure', async () => {
    let release: () => void = () => undefined
    const gate = new Promise<void>(resolve => { release = resolve })
    server.use(previewHandler(), gateway.mutation('AcceptStoreInvitation', async () => { await gate; return errorResponse('SERVICE_UNAVAILABLE') }))
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.type(await screen.findByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(await screen.findByRole('button', { name: 'Aceptando…' })).toBeDisabled()
    expect(screen.getByLabelText('Nombre')).toBeDisabled()
    expect(screen.getByLabelText('Contraseña')).toBeDisabled()
    release()
    expect(await screen.findByRole('alert')).toHaveTextContent('El servicio no está disponible')
    expect(screen.getByLabelText('Nombre')).toBeEnabled()
    await waitFor(() => expect(screen.getByLabelText('Contraseña')).toHaveFocus())
    expect(screen.getByText('Vuelve a escribir tu contraseña y su confirmación para intentarlo de nuevo.')).toBeInTheDocument()
  })

  it('clears the Apollo cache when the new session is adopted', async () => {
    server.use(previewHandler(), gateway.mutation('AcceptStoreInvitation', () => HttpResponse.json({ data: { acceptStoreInvitation: loginPayload('staff') } })))
    const user = userEvent.setup()
    const { client } = renderApp(`/invitacion/${TOKEN}`)
    const clear = vi.spyOn(client, 'clearStore')
    await user.type(await screen.findByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    await screen.findByText('Panel de Pickaroo')
    expect(clear).toHaveBeenCalled()
  })

  it('lands where the new access allows: the storefront when the session has no dashboard permissions', async () => {
    server.use(previewHandler(), ...catalogHandlers, gateway.mutation('AcceptStoreInvitation', () => HttpResponse.json({ data: { acceptStoreInvitation: loginPayload('customer') } })))
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.type(await screen.findByLabelText('Contraseña'), PASSWORD)
    await user.type(screen.getByLabelText('Confirma la contraseña'), PASSWORD)
    await user.click(screen.getByRole('button', { name: 'Crear cuenta y aceptar' }))
    expect(await screen.findByText('Manzanas Rojas')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(/^\/$/)
  })

  it('starts from a clean form when the link changes', async () => {
    server.use(gateway.query('StoreInvitation', ({ variables }) => HttpResponse.json({ data: { storeInvitation: preview({ name: variables.token === 'second' ? 'Otra Persona' : 'Nora Gómez' }) } })))
    const { router } = renderApp('/invitacion/first')
    await waitFor(() => expect(screen.getByLabelText('Nombre')).toHaveValue('Nora Gómez'))
    await userEvent.setup().type(screen.getByLabelText('Contraseña'), 'abc')
    await router.navigate('/invitacion/second')
    await waitFor(() => expect(screen.getByLabelText('Nombre')).toHaveValue('Otra Persona'))
    expect(screen.getByLabelText('Contraseña')).toHaveValue('')
  })

  it('renders in English', async () => {
    await i18n.changeLanguage('en')
    server.use(previewHandler())
    renderApp(`/invitacion/${TOKEN}`)
    expect(await screen.findByRole('button', { name: 'Create account and accept' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'You are invited to Pickaroo' })).toBeInTheDocument()
    expect(screen.getByText('Branch staff')).toBeInTheDocument()
  })
})

describe('invitation page: ended and failed links', () => {
  it.each([
    ['INVITATION_NOT_FOUND', 'Invitación no válida', 'ya lo reemplazó una invitación más reciente'],
    ['INVITATION_EXPIRED', 'La invitación venció', 'Pide a tu propietario de tienda, o a Pickaroo, que te envíe una invitación nueva.'],
    ['INVITATION_USED', 'Esta invitación ya se usó', 'Ya fue aceptada.'],
  ])('shows a clear screen for %s', async (code, title, text) => {
    server.use(previewError(code))
    renderApp(`/invitacion/${TOKEN}`)
    expect(await screen.findByRole('heading', { name: title })).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(text)
    expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument()
    expect(screen.queryByText('Mensaje interno del API')).not.toBeInTheDocument()
  })

  it('offers to sign in when the invitation was already used', async () => {
    server.use(previewError('INVITATION_USED'))
    renderApp(`/invitacion/${TOKEN}`)
    expect(await screen.findByRole('link', { name: 'Ir a iniciar sesión' })).toHaveAttribute('href', '/login')
  })

  it('shows the rate limit message with a retry that loads the invitation', async () => {
    let calls = 0
    server.use(gateway.query('StoreInvitation', () => {
      calls++
      return calls === 1 ? errorResponse('RATE_LIMITED', { retryAfterSeconds: 60 }) : HttpResponse.json({ data: { storeInvitation: preview() } })
    }))
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos. Espera un momento y vuelve a intentarlo.')
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByLabelText('Contraseña')).toBeInTheDocument()
  })

  it('shows the unavailable message when the service is down', async () => {
    server.use(previewError('SERVICE_UNAVAILABLE'))
    renderApp(`/invitacion/${TOKEN}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('El servicio no está disponible por ahora.')
  })
})

describe('invitation page: existing account', () => {
  const existing = { accountExists: true, email: staffUser.email, privacyNoticeRequired: true, privacyNoticeVersion: '2026-01' }

  it('asks to sign in, comes back after the login and replaces the stored session on accept', async () => {
    let forAccount: { variables: Record<string, unknown>; authorization: string | null } | undefined
    server.use(
      previewHandler(existing),
      loginHandler('staff'),
      gateway.mutation('AcceptStoreInvitationForAccount', ({ variables, request }) => {
        forAccount = { variables, authorization: request.headers.get('authorization') }
        return HttpResponse.json({ data: { acceptStoreInvitationForAccount: { ...loginPayload('owner'), user: staffUser } } })
      }),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    expect(await screen.findByText(/u1@pickaroo.test ya tiene una cuenta de Pickaroo/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Contraseña')).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Iniciar sesión para aceptar' }))

    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(`/login?next=${encodeURIComponent(`/invitacion/${TOKEN}`)}`)
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue(staffUser.email)
    await user.type(screen.getByLabelText('Contraseña'), 'secreto123')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByText(/Iniciaste sesión como u1@pickaroo.test/)).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent(`/invitacion/${TOKEN}`)
    expect(getToken()).toBe('token-staff')
    await user.click(screen.getByRole('button', { name: 'Aceptar invitación' }))
    expect(screen.getByRole('checkbox')).toHaveFocus()
    expect(forAccount).toBeUndefined()
    await user.click(screen.getByRole('checkbox'))
    await user.click(screen.getByRole('button', { name: 'Aceptar invitación' }))

    expect(await screen.findByText('Panel de Pickaroo')).toBeInTheDocument()
    expect(forAccount).toEqual({ variables: { token: TOKEN, privacyNotice: { accepted: true, version: '2026-01' } }, authorization: 'Bearer token-staff' })
    expect(getToken()).toBe('token-owner')
    expect(getRefreshToken()).toBe('refresh-owner')
  })

  it('accepts without a consent when the privacy notice is not required', async () => {
    storeSession()
    let variables: Record<string, unknown> | undefined
    server.use(
      sessionHandler('staff'),
      previewHandler({ ...existing, privacyNoticeRequired: false, privacyNoticeVersion: null }),
      gateway.mutation('AcceptStoreInvitationForAccount', ({ variables: v }) => { variables = v; return HttpResponse.json({ data: { acceptStoreInvitationForAccount: loginPayload('staff') } }) }),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.click(await screen.findByRole('button', { name: 'Aceptar invitación' }))
    await screen.findByText('Panel de Pickaroo')
    expect(variables).toEqual({ token: TOKEN })
  })

  it('shows the mismatch, role conflict and expiry outcomes of the acceptance', async () => {
    storeSession()
    let code = 'INVITATION_EMAIL_MISMATCH'
    server.use(
      sessionHandler('staff'),
      previewHandler({ ...existing, privacyNoticeRequired: false }),
      gateway.mutation('AcceptStoreInvitationForAccount', () => errorResponse(code, { currentRole: 'OWNER', role: 'STAFF' })),
    )
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    await user.click(await screen.findByRole('button', { name: 'Aceptar invitación' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Esta invitación es para otro correo.')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
    code = 'INVITATION_ROLE_CONFLICT'
    await user.click(screen.getByRole('button', { name: 'Aceptar invitación' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Tu cuenta ya tiene el rol Propietario y esta invitación es para Personal de sucursal.'))
    code = 'INVITATION_STORE_OWNER_CHANGED'
    await user.click(screen.getByRole('button', { name: 'Aceptar invitación' }))
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('ya tiene otro propietario'))
    code = 'INVITATION_USED'
    await user.click(screen.getByRole('button', { name: 'Aceptar invitación' }))
    expect(await screen.findByRole('heading', { name: 'Esta invitación ya se usó' })).toBeInTheDocument()
  })

  it('asks a user signed in with another account to switch, with the invited e-mail prefilled', async () => {
    storeSession()
    server.use(sessionHandler('customer'), logoutHandler(), previewHandler({ ...existing, email: 'otra@example.test' }))
    const user = userEvent.setup()
    renderApp(`/invitacion/${TOKEN}`)
    expect(await screen.findByText(/Iniciaste sesión con otra cuenta/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Aceptar invitación' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión e iniciar con ese correo' }))
    expect(await screen.findByRole('heading', { name: 'Iniciar sesión' })).toBeInTheDocument()
    expect(screen.getByLabelText('Correo electrónico')).toHaveValue('otra@example.test')
    expect(screen.getByTestId('location')).toHaveTextContent(`/login?next=${encodeURIComponent(`/invitacion/${TOKEN}`)}`)
    expect(getToken()).toBeNull()
  })
})
