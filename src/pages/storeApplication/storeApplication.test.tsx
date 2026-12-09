import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { saveDraftToken } from '../../storeApplication/draftToken'
import { gateway } from '../../test/fixtures'
import { renderApp } from '../../test/render'
import { server } from '../../test/server'
import { APPLICANT_EMAIL, apiError, applicationView, documentSlot, DRAFT_TOKEN, filledForm, LEGAL_VERSION, storedView } from '../../test/storeApplication'
import type { ApplicationView } from '../../storeApplication/form'

const statusHandler = (view: ApplicationView) =>
  gateway.query('StoreApplicationStatus', ({ variables }) => {
    expect(variables.token).toBe(DRAFT_TOKEN)
    return HttpResponse.json({ data: { storeApplicationStatus: view } })
  })

/** Opens the form with a stored token and the given application. */
async function openForm(view: ApplicationView, route = '/registrar-tienda') {
  saveDraftToken(DRAFT_TOKEN)
  server.use(statusHandler(view))
  const result = renderApp(route)
  await screen.findByRole('heading', { name: 'Datos de la empresa' })
  return result
}

/** The error summary: focused when errors show, not a live region. */
const errorSummary = () => {
  const summary = document.getElementById('sa-error-summary')
  expect(summary).not.toBeNull()
  expect(summary).not.toHaveAttribute('role')
  return summary as HTMLElement
}

const stepButton = (name: RegExp) => within(screen.getByRole('navigation', { name: 'Pasos de la solicitud' })).getByRole('button', { name })

describe('store application: email verification', () => {
  it('sends the code, verifies it and keeps the token in sessionStorage only', async () => {
    const calls: string[] = []
    server.use(
      gateway.mutation('StartStoreApplication', ({ variables }) => {
        calls.push(`start:${variables.email}`)
        return HttpResponse.json({ data: { startStoreApplication: { accepted: true } } })
      }),
      gateway.mutation('VerifyStoreApplicationEmail', ({ variables }) => {
        calls.push(`verify:${variables.code}`)
        return HttpResponse.json({ data: { verifyStoreApplicationEmail: { token: DRAFT_TOKEN, expiresAt: '2027-01-07T00:00:00.000Z' } } })
      }),
      statusHandler(applicationView()),
    )
    const user = userEvent.setup()
    renderApp('/registrar-tienda')
    await user.type(await screen.findByLabelText('Correo electrónico'), APPLICANT_EMAIL)
    expect(document.title).toBe('Pickaroo | Registra tu tienda')
    await user.click(screen.getByRole('button', { name: 'Enviar código' }))
    const code = await screen.findByLabelText('Código de verificación')
    expect(code).toHaveFocus()
    expect(screen.getByRole('button', { name: /Reenviar en \d+ segundos/ })).toBeDisabled()
    await user.type(code, '123456')
    await user.click(screen.getByRole('button', { name: 'Verificar' }))
    expect(await screen.findByRole('heading', { name: 'Datos de la empresa' })).toHaveFocus()
    expect(calls).toEqual([`start:${APPLICANT_EMAIL}`, 'verify:123456'])
    expect(window.sessionStorage.getItem('pickaroo.storeApplication.token')).toBe(DRAFT_TOKEN)
    const local = JSON.stringify({ ...window.localStorage })
    expect(local).not.toContain(DRAFT_TOKEN)
    expect(local).not.toContain(APPLICANT_EMAIL)
    expect(JSON.stringify({ ...window.sessionStorage })).not.toContain(APPLICANT_EMAIL)
  })

  it('validates the email in the app before asking for a code', async () => {
    let calls = 0
    server.use(gateway.mutation('StartStoreApplication', () => { calls++; return HttpResponse.json({ data: { startStoreApplication: { accepted: true } } }) }))
    const user = userEvent.setup()
    renderApp('/registrar-tienda')
    await user.type(await screen.findByLabelText('Correo electrónico'), 'no-es-correo')
    await user.click(screen.getByRole('button', { name: 'Enviar código' }))
    const email = screen.getByLabelText('Correo electrónico')
    expect(email).toHaveAttribute('aria-invalid', 'true')
    expect(email).toHaveAccessibleDescription('Escribe un correo electrónico válido.')
    expect(email).toHaveFocus()
    expect(calls).toBe(0)
  })

  async function reachCode(user: ReturnType<typeof userEvent.setup>) {
    renderApp('/registrar-tienda')
    await user.type(await screen.findByLabelText('Correo electrónico'), APPLICANT_EMAIL)
    await user.click(screen.getByRole('button', { name: 'Enviar código' }))
    await user.type(await screen.findByLabelText('Código de verificación'), '000000')
    await user.click(screen.getByRole('button', { name: 'Verificar' }))
  }

  it('a wrong code says how many attempts remain', async () => {
    server.use(
      gateway.mutation('StartStoreApplication', () => HttpResponse.json({ data: { startStoreApplication: { accepted: true } } })),
      gateway.mutation('VerifyStoreApplicationEmail', () => apiError({ code: 'VERIFICATION_CODE_INVALID', attemptsRemaining: 3 })),
    )
    const user = userEvent.setup()
    await reachCode(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('El código no es correcto. Te quedan 3 intentos.')
    expect(screen.getByLabelText('Código de verificación')).toHaveValue('')
    expect(screen.queryByText('API message never shown')).not.toBeInTheDocument()
  })

  it('an expired code lets the applicant ask for a new one right away', async () => {
    server.use(
      gateway.mutation('StartStoreApplication', () => HttpResponse.json({ data: { startStoreApplication: { accepted: true } } })),
      gateway.mutation('VerifyStoreApplicationEmail', () => apiError({ code: 'VERIFICATION_CODE_EXPIRED' })),
    )
    const user = userEvent.setup()
    await reachCode(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('El código venció o se agotaron sus intentos. Pide uno nuevo.')
    const resend = screen.getByRole('button', { name: 'Reenviar código' })
    expect(resend).toBeEnabled()
    await user.click(resend)
    expect(await screen.findByText(`Te enviamos un código nuevo a ${APPLICANT_EMAIL}.`)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Reenviar en \d+ segundos/ })).toBeDisabled()
  })

  it('a locked email says when to try again', async () => {
    server.use(
      gateway.mutation('StartStoreApplication', () => HttpResponse.json({ data: { startStoreApplication: { accepted: true } } })),
      gateway.mutation('VerifyStoreApplicationEmail', () => apiError({ code: 'RATE_LIMITED', retryAfterSeconds: 90 })),
    )
    const user = userEvent.setup()
    await reachCode(user)
    expect(await screen.findByRole('alert')).toHaveTextContent('Demasiados intentos. Intenta de nuevo en 2 minutos.')
  })

  it('an expired draft token goes back to the email step and forgets the token', async () => {
    saveDraftToken(DRAFT_TOKEN)
    server.use(gateway.query('StoreApplicationStatus', () => apiError({ code: 'APPLICATION_TOKEN_INVALID' })))
    renderApp('/registrar-tienda')
    expect(await screen.findByText(/Tu acceso a la solicitud venció/)).toBeInTheDocument()
    expect(screen.getByLabelText('Correo electrónico')).toBeInTheDocument()
    expect(window.sessionStorage.getItem('pickaroo.storeApplication.token')).toBeNull()
  })
})

describe('store application: steps and saving', () => {
  it('blocks Next on client errors: messages, aria-invalid, focus on the first and no request', async () => {
    let saves = 0
    server.use(gateway.mutation('SaveStoreApplicationDraft', () => { saves++; return HttpResponse.json({ data: { saveStoreApplicationDraft: applicationView() } }) }))
    const user = userEvent.setup()
    await openForm(applicationView())
    expect(screen.getByText(/Necesitamos tus datos fiscales/)).toBeInTheDocument()
    expect(stepButton(/Empresa/)).toHaveAttribute('aria-current', 'step')
    await user.click(screen.getByLabelText('Persona moral (empresa)'))
    await user.type(screen.getByLabelText(/^RFC/), 'ABC680524P74')
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }))
    const legalName = screen.getByLabelText(/^Razón social/)
    expect(legalName).toHaveFocus()
    expect(legalName).toHaveAttribute('aria-invalid', 'true')
    const rfc = screen.getByLabelText(/^RFC/)
    expect(rfc).toHaveAccessibleDescription('12 caracteres, con homoclave. La homoclave del RFC no es correcta: revisa el último carácter.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(errorSummary()).toHaveTextContent('RFC: La homoclave del RFC no es correcta')
    expect(saves).toBe(0)
  })

  it('filters the tax regimes by person type', async () => {
    const user = userEvent.setup()
    await openForm(applicationView())
    await user.click(screen.getByLabelText('Persona física'))
    const regime = screen.getByLabelText(/^Régimen fiscal/)
    const options = within(regime).getAllByRole('option').map(option => option.getAttribute('value'))
    expect(options).toContain('612')
    expect(options).toContain('626')
    expect(options).not.toContain('601')
    await user.click(screen.getByLabelText('Persona moral (empresa)'))
    expect(within(screen.getByLabelText(/^Régimen fiscal/)).getAllByRole('option').map(o => o.getAttribute('value'))).toContain('601')
    expect(screen.getByRole('group', { name: 'Acta constitutiva' })).toBeInTheDocument()
  })

  it('saves only what changed when leaving a step, shows "saved" and focuses the next step', async () => {
    const inputs: unknown[] = []
    const stored = storedView(filledForm())
    server.use(gateway.mutation('SaveStoreApplicationDraft', ({ variables }) => {
      expect(variables.token).toBe(DRAFT_TOKEN)
      inputs.push(variables.input)
      return HttpResponse.json({ data: { saveStoreApplicationDraft: { ...stored, company: { ...stored.company, tradeName: 'Abarrotes Doña Mary' } } } })
    }))
    const user = userEvent.setup()
    await openForm(stored)
    const tradeName = screen.getByLabelText(/^Nombre comercial/)
    await user.clear(tradeName)
    await user.type(tradeName, 'Abarrotes Doña Mary')
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }))
    expect(await screen.findByRole('heading', { name: 'Representante legal' })).toHaveFocus()
    expect(inputs).toEqual([{ company: { tradeName: 'Abarrotes Doña Mary' } }])
    expect(screen.getByText('Cambios guardados.')).toBeInTheDocument()
    expect(stepButton(/Representante/)).toHaveAttribute('aria-current', 'step')
    // Nothing changed on this step: moving on sends nothing.
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }))
    await screen.findByRole('heading', { name: 'Sucursales' })
    expect(inputs).toHaveLength(1)
  })

  it('maps every server violation to its field, focuses the first and lists them all', async () => {
    const stored = storedView(filledForm())
    server.use(gateway.mutation('SaveStoreApplicationDraft', () => apiError({
      code: 'INVALID_POSTAL_CODE', field: 'company.fiscalAddress.postalCode', reason: 'STATE_MISMATCH',
      violations: [
        { field: 'company.fiscalAddress.postalCode', rule: 'INVALID_POSTAL_CODE', reason: 'STATE_MISMATCH' },
        { field: 'company.scianCode', rule: 'INVALID_SCIAN' },
      ],
    })))
    const user = userEvent.setup()
    await openForm(stored)
    const postal = screen.getAllByLabelText(/^Código postal/)[0]
    await user.clear(postal)
    await user.type(postal, '06700')
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }))
    const scian = screen.getByLabelText(/^Actividad económica/)
    await waitFor(() => expect(scian).toHaveFocus())
    expect(scian).toHaveAttribute('aria-invalid', 'true')
    expect(postal).toHaveAttribute('aria-invalid', 'true')
    expect(postal).toHaveAccessibleDescription('5 dígitos. El código postal no es del estado que elegiste.')
    const summary = errorSummary()
    expect(summary).toHaveTextContent('Hay 2 datos por corregir')
    expect(screen.getByRole('heading', { name: 'Datos de la empresa' })).toBeInTheDocument()
  })

  it('shows the API warning when employees lose removed branches', async () => {
    const form = filledForm()
    const stored = storedView(form)
    server.use(gateway.mutation('SaveStoreApplicationDraft', () => HttpResponse.json({ data: { saveStoreApplicationDraft: {
      ...stored, warnings: [{ code: 'EMPLOYEE_BRANCHES_PRUNED', field: 'employees[1].branchIndexes' }],
    } } })))
    const user = userEvent.setup()
    await openForm(stored)
    await user.click(stepButton(/Sucursales/))
    await screen.findByRole('heading', { name: 'Sucursales' })
    const phone = screen.getByLabelText(/^Teléfono de la sucursal/)
    await user.clear(phone)
    await user.type(phone, '5511112222')
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }))
    expect(await screen.findByText('El empleado 2 perdió sucursales que ya no existen: revisa dónde trabajará.')).toBeInTheDocument()
  })

  it('adds and removes branches with a weekly schedule, and sends the list whole', async () => {
    const inputs: Array<Record<string, unknown>> = []
    const stored = storedView(filledForm())
    server.use(gateway.mutation('SaveStoreApplicationDraft', ({ variables }) => {
      inputs.push(variables.input as Record<string, unknown>)
      return HttpResponse.json({ data: { saveStoreApplicationDraft: stored } })
    }))
    const user = userEvent.setup()
    await openForm(stored)
    await user.click(stepButton(/Sucursales/))
    await screen.findByRole('heading', { name: 'Sucursales' })
    await user.click(screen.getByRole('button', { name: 'Agregar sucursal' }))
    const name = screen.getAllByLabelText(/^Nombre de la sucursal/)[1]
    expect(name).toHaveFocus()
    await user.type(name, 'Norte')
    expect(screen.getByRole('group', { name: 'Sucursal 2' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Quitar la sucursal 2' }))
    expect(screen.getByRole('button', { name: 'Agregar sucursal' })).toHaveFocus()
    expect(screen.queryByRole('group', { name: 'Sucursal 2' })).not.toBeInTheDocument()
    await user.click(screen.getAllByLabelText('Abre el martes')[0])
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }))
    await screen.findByRole('heading', { name: 'Datos bancarios' })
    expect(Object.keys(inputs[0])).toEqual(['branches'])
    expect((inputs[0].branches as Array<{ weeklySchedule: unknown }>)[0].weeklySchedule).toEqual([
      { dayOfWeek: 1, open: '09:00', close: '18:00' }, { dayOfWeek: 2, open: '09:00', close: '18:00' },
    ])
  })

  it('checks the CLABE as it is typed and shows the bank the API resolved', async () => {
    const user = userEvent.setup()
    await openForm(storedView(filledForm()))
    await user.click(stepButton(/Banco/))
    await screen.findByRole('heading', { name: 'Datos bancarios' })
    expect(screen.getByText('Banco según la CLABE guardada: BBVA MEXICO')).toBeInTheDocument()
    const clabe = screen.getByLabelText(/^CLABE interbancaria/)
    expect(clabe).toHaveAccessibleDescription('Ya guardamos **************7899. Escríbelo solo si quieres cambiarlo.')
    await user.type(clabe, '012180001234567890')
    expect(screen.getByText('Esta CLABE no es válida: revisa los 18 dígitos.')).toBeInTheDocument()
    await user.clear(clabe)
    await user.type(clabe, '012180001234567899')
    expect(screen.getByText('El dígito de control de la CLABE es correcto.')).toBeInTheDocument()
  })

  it('employees: courier vehicle and licence, branches to choose', async () => {
    const user = userEvent.setup()
    await openForm(storedView(filledForm()))
    await user.click(stepButton(/Empleados/))
    await screen.findByRole('heading', { name: 'Empleados' })
    await user.click(screen.getByRole('button', { name: 'Agregar empleado' }))
    expect(screen.getByLabelText(/^Nombre completo/)).toHaveFocus()
    await user.selectOptions(screen.getByLabelText(/^Puesto/), 'DELIVERY')
    await user.selectOptions(screen.getByLabelText(/^Vehículo/), 'MOTORCYCLE')
    expect(screen.getByLabelText(/^Número de licencia de conducir/)).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'Sucursales donde trabajará' })).getByLabelText('Centro')).not.toBeChecked()
  })

  it('freezes the step while saving so no edit is lost', async () => {
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const stored = storedView(filledForm())
    server.use(gateway.mutation('SaveStoreApplicationDraft', async () => {
      await gate
      return HttpResponse.json({ data: { saveStoreApplicationDraft: { ...stored, company: { ...stored.company, website: 'https://abarrotes.test' } } } })
    }))
    const user = userEvent.setup()
    await openForm(stored)
    await user.type(screen.getByLabelText(/^Sitio web/), 'https://abarrotes.test')
    await user.click(screen.getByRole('button', { name: 'Continuar después' }))
    expect(await screen.findByText('Guardando…')).toBeInTheDocument()
    const tradeName = screen.getByLabelText(/^Nombre comercial/)
    expect(tradeName).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Guardar y continuar' })).toBeDisabled()
    await user.type(tradeName, ' extra')
    release()
    expect(await screen.findByText(/verifica tu correo de nuevo: retomarás la misma solicitud/)).toBeInTheDocument()
    expect(screen.getByLabelText(/^Nombre comercial/)).toBeEnabled()
    expect(screen.getByLabelText(/^Nombre comercial/)).toHaveValue('Abarrotes Centro')
  })

  it('"continue later" saves and explains how to resume', async () => {
    let saves = 0
    const stored = storedView(filledForm())
    server.use(gateway.mutation('SaveStoreApplicationDraft', () => { saves++; return HttpResponse.json({ data: { saveStoreApplicationDraft: stored } }) }))
    const user = userEvent.setup()
    await openForm(stored)
    await user.type(screen.getByLabelText(/^Sitio web/), 'https://abarrotes.test')
    await user.click(screen.getByRole('button', { name: 'Continuar después' }))
    expect(await screen.findByText(/verifica tu correo de nuevo: retomarás la misma solicitud/)).toBeInTheDocument()
    expect(saves).toBe(1)
  })
})

describe('store application: review and submit', () => {
  const accepted = (view: ApplicationView) => ({ ...view, consents: view.consents.map(c => ({ ...c, acceptedVersion: LEGAL_VERSION, upToDate: true })) })

  it('accepts the consents with the current version, then submits and confirms', async () => {
    const inputs: unknown[] = []
    const stored = storedView(filledForm())
    server.use(
      gateway.mutation('SaveStoreApplicationDraft', ({ variables }) => { inputs.push(variables.input); return HttpResponse.json({ data: { saveStoreApplicationDraft: accepted(stored) } }) }),
      gateway.mutation('SubmitStoreApplication', ({ variables }) => {
        expect(variables.token).toBe(DRAFT_TOKEN)
        return HttpResponse.json({ data: { submitStoreApplication: { ...accepted(stored), status: 'SUBMITTED', editable: false } } })
      }),
    )
    const user = userEvent.setup()
    await openForm(stored)
    await user.click(stepButton(/Revisión/))
    await screen.findByRole('heading', { name: 'Revisión y consentimientos' })
    expect(screen.getByRole('region', { name: 'Datos de la empresa' })).toHaveTextContent('Abarrotes del Centro')
    expect(screen.getByRole('region', { name: 'Datos bancarios' })).toHaveTextContent('BBVA MEXICO')
    expect(screen.getAllByRole('link', { name: '(leer el texto)' })[0]).toHaveAttribute('href', '/legal/privacy-notice')
    expect(screen.getAllByText('Versión draft-2026-12')).toHaveLength(5)
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    // Unchecked consents stop the submit in the app.
    expect(screen.getByLabelText(/Leí y acepto el aviso de privacidad/)).toHaveFocus()
    for (const checkbox of screen.getAllByRole('checkbox')) await user.click(checkbox)
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    expect(await screen.findByRole('heading', { name: 'Recibimos tu solicitud' })).toHaveFocus()
    expect(inputs).toEqual([{ consents: {
      privacyNotice: { accepted: true, version: LEGAL_VERSION },
      merchantTerms: { accepted: true, version: LEGAL_VERSION },
      truthfulnessDeclaration: { accepted: true, version: LEGAL_VERSION },
      documentVerification: { accepted: true, version: LEGAL_VERSION },
      employeeDataAuthorization: { accepted: true, version: LEGAL_VERSION },
    } }])
    expect(screen.getByRole('link', { name: 'Ver el estado de mi solicitud' })).toHaveAttribute('href', '/registrar-tienda/estado')
    await user.click(screen.getByRole('button', { name: 'Olvidar esta solicitud en este dispositivo' }))
    expect(await screen.findByText(/Olvidamos la solicitud en este dispositivo/)).toBeInTheDocument()
    expect(screen.getByLabelText('Correo electrónico')).toBeInTheDocument()
    expect(window.sessionStorage.getItem('pickaroo.storeApplication.token')).toBeNull()
  })

  it('APPLICATION_INCOMPLETE takes the applicant to the first missing field', async () => {
    const stored = accepted(storedView(filledForm()))
    server.use(gateway.mutation('SubmitStoreApplication', () => apiError({ code: 'APPLICATION_INCOMPLETE', fields: ['bank.accountHolder', 'consents.privacyNotice'] })))
    const user = userEvent.setup()
    await openForm(stored)
    await user.click(stepButton(/Revisión/))
    await screen.findByRole('heading', { name: 'Revisión y consentimientos' })
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    expect(await screen.findByRole('heading', { name: 'Datos bancarios' })).toBeInTheDocument()
    const holder = screen.getByLabelText(/^Titular de la cuenta/)
    await waitFor(() => expect(holder).toHaveFocus())
    expect(holder).toHaveAccessibleDescription('Debe ser igual al nombre o razón social de la empresa. Este dato es obligatorio.')
    expect(errorSummary()).toHaveTextContent('Hay 1 dato más por corregir en otro paso.')
  })

  it('a submitted application opens as not editable, with a link to its status', async () => {
    saveDraftToken(DRAFT_TOKEN)
    server.use(statusHandler(storedView(filledForm(), { status: 'SUBMITTED', editable: false })))
    renderApp('/registrar-tienda')
    expect(await screen.findByRole('heading', { name: 'Tu solicitud ya no se puede editar' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Ver el estado de mi solicitud' })).toBeInTheDocument()
  })
})

describe('store application: status and legal pages', () => {
  it('shows the status, the requested changes and the history, and lets the applicant keep editing', async () => {
    saveDraftToken(DRAFT_TOKEN)
    server.use(statusHandler(storedView(filledForm(), {
      status: 'CHANGES_REQUESTED', editable: true,
      statusHistory: [
        { status: 'DRAFT', at: '2026-12-01T10:00:00.000Z', reason: null },
        { status: 'SUBMITTED', at: '2026-12-02T10:00:00.000Z', reason: null },
        { status: 'IN_REVIEW', at: '2026-12-03T10:00:00.000Z', reason: null },
        { status: 'CHANGES_REQUESTED', at: '2026-12-04T10:00:00.000Z', reason: 'Sube una CLABE a nombre de la empresa.' },
      ] as ApplicationView['statusHistory'],
    })))
    renderApp('/registrar-tienda/estado')
    expect(await screen.findByText('Estado actual:')).toHaveTextContent('Estado actual: Cambios solicitados')
    expect(document.title).toBe('Pickaroo | Estado de tu solicitud')
    expect(within(screen.getByRole('region', { name: 'Cambios que te pedimos' })).getByText('Sube una CLABE a nombre de la empresa.')).toBeInTheDocument()
    expect(within(screen.getByRole('region', { name: 'Historial' })).getAllByRole('listitem')).toHaveLength(4)
    expect(screen.getByRole('link', { name: 'Continuar editando' })).toHaveAttribute('href', '/registrar-tienda')
  })

  it('forgets the application on this device from the status page', async () => {
    saveDraftToken(DRAFT_TOKEN)
    server.use(statusHandler(storedView(filledForm(), { status: 'SUBMITTED', editable: false })))
    const user = userEvent.setup()
    renderApp('/registrar-tienda/estado')
    await user.click(await screen.findByRole('button', { name: 'Olvidar esta solicitud en este dispositivo' }))
    expect(screen.getByText(/Olvidamos la solicitud en este dispositivo/)).toBeInTheDocument()
    expect(window.sessionStorage.getItem('pickaroo.storeApplication.token')).toBeNull()
    expect(screen.getByRole('link', { name: 'Verificar mi correo' })).toBeInTheDocument()
  })

  it('without a token asks to verify the email', async () => {
    renderApp('/registrar-tienda/estado')
    expect(await screen.findByText('Para ver el estado de tu solicitud, verifica tu correo.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Verificar mi correo' })).toHaveAttribute('href', '/registrar-tienda')
  })

  it('legal texts are placeholders until PIC-150', async () => {
    renderApp('/legal/merchant-terms')
    expect(await screen.findByRole('heading', { name: 'Términos y condiciones para comercios' })).toBeInTheDocument()
    expect(document.title).toBe('Pickaroo | Términos y condiciones para comercios')
    expect(screen.getByText(/Texto en revisión/)).toBeInTheDocument()
  })

  it('the register page links to the store application and keeps its card inside narrow screens', () => {
    renderApp('/registro')
    const link = screen.getByRole('link', { name: '¿Tienes una tienda? Regístrala' })
    expect(link).toHaveAttribute('href', '/registrar-tienda')
    // jsdom has no layout: check the classes that keep the card within 375 px (flex page, shrinkable card and inputs).
    const card = link.closest('form') as HTMLElement
    expect(card).toHaveClass('w-full', 'min-w-0', 'max-w-sm')
    expect(card.parentElement).toHaveClass('flex', 'justify-center')
    expect(card.parentElement).not.toHaveClass('grid')
    expect(screen.getByLabelText('Contraseña')).toHaveClass('w-full', 'min-w-0')
    expect(screen.getByRole('group', { name: 'Idioma' }).parentElement).toHaveClass('flex-wrap')
  })
})

describe('store application: documents', () => {
  const UPLOAD_URL = 'https://api.cloudinary.test/v1_1/demo/auto/upload'
  const ticket = { __typename: 'StoreApplicationUploadTicket', uploadId: 'up-1', uploadUrl: UPLOAD_URL, expiresAt: new Date(Date.now() + 600_000).toISOString(), maxBytes: 10 * 1024 * 1024,
    fields: [{ __typename: 'StoreApplicationUploadField', name: 'public_id', value: 'pickaroo/private/store-applications/abc.pdf' }, { __typename: 'StoreApplicationUploadField', name: 'signature', value: 'sig' }] }
  const pdf = () => new File(['%PDF-1.7 contenido'], 'mi-ine-frente.pdf', { type: 'application/pdf' })
  // The storage answers with CORS headers, like Cloudinary; the browser preflights the upload because it listens to progress.
  const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': '*' }
  // The multipart body is checked as text: undici's formData() parser rejects jsdom's File parts.
  const storage = (resolver: (body: string) => void = () => {}) => [
    http.options(UPLOAD_URL, () => new HttpResponse(null, { status: 204, headers: CORS })),
    http.post(UPLOAD_URL, async ({ request }) => { resolver(await request.text()); return HttpResponse.json({ ok: true }, { headers: CORS }) }),
  ]
  const part = (body: string, name: string) => new RegExp(`name="${name}"(?:; filename="([^"]*)")?\r\n(?:Content-Type: ([^\r]+)\r\n)?\r\n([^\r]*)`).exec(body)

  async function openDocuments(view: ApplicationView) {
    const user = userEvent.setup()
    await openForm(view)
    await user.click(stepButton(/Documentos/))
    await screen.findByRole('heading', { name: 'Documentos' })
    return user
  }

  it('uploads straight to storage without the file name, retries the confirmation and shows the document as received', async () => {
    const calls: string[] = []
    const stored = storedView(filledForm(), { documents: [documentSlot('ID_FRONT'), documentSlot('SANITARY_PERMIT', { branchIndex: 0 })] })
    server.use(
      gateway.mutation('RequestStoreApplicationUpload', ({ variables }) => {
        calls.push('request')
        expect(variables).toMatchObject({ token: DRAFT_TOKEN, kind: 'ID_FRONT', branchIndex: null, contentType: 'application/pdf', size: pdf().size, issuedOn: null })
        expect(JSON.stringify(variables)).not.toContain('mi-ine-frente')
        return HttpResponse.json({ data: { requestStoreApplicationUpload: ticket } })
      }),
      ...storage(body => {
        calls.push('storage')
        expect(part(body, 'public_id')?.[3]).toBe('pickaroo/private/store-applications/abc.pdf')
        expect(part(body, 'signature')?.[3]).toBe('sig')
        const file = part(body, 'file')
        expect(file?.[1]).toBe('document')
        expect(file?.[2]).toBe('application/pdf')
        expect(file?.[3]).toBe('%PDF-1.7 contenido')
        expect(body).not.toContain('mi-ine')
      }),
      gateway.mutation('ConfirmStoreApplicationUpload', ({ variables }) => {
        calls.push('confirm')
        expect(variables.uploadId).toBe('up-1')
        if (calls.filter(call => call === 'confirm').length === 1) return apiError({ code: 'UPLOAD_VERIFICATION_FAILED', reason: 'NOT_UPLOADED' })
        return HttpResponse.json({ data: { confirmStoreApplicationUpload: { ...stored, documents: [
          documentSlot('ID_FRONT', { status: 'UPLOADED', contentType: 'application/pdf', bytes: 2_097_152, uploadedAt: '2026-12-08T10:00:00.000Z' }),
          stored.documents[1],
        ] } } })
      }),
    )
    const user = await openDocuments(stored)
    expect(screen.getByText('Permiso sanitario · Centro')).toBeInTheDocument()
    await user.upload(screen.getByLabelText('Elegir archivo: Identificación del representante (frente)'), pdf())
    expect(await screen.findByText(/Recibido · PDF · 2.0 MB/)).toBeInTheDocument()
    expect(screen.getByText(/mi-ine-frente.pdf/)).toBeInTheDocument()
    expect(calls).toEqual(['request', 'storage', 'confirm', 'confirm'])
    expect(screen.getByRole('button', { name: 'Quitar Identificación del representante (frente)' })).toBeInTheDocument()
  })

  it('blocks leaving the step while a document uploads', async () => {
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const stored = storedView(filledForm(), { documents: [documentSlot('ID_FRONT')] })
    server.use(
      gateway.mutation('RequestStoreApplicationUpload', async () => { await gate; return HttpResponse.json({ data: { requestStoreApplicationUpload: ticket } }) }),
      ...storage(),
      gateway.mutation('ConfirmStoreApplicationUpload', () => HttpResponse.json({ data: { confirmStoreApplicationUpload: { ...stored, documents: [documentSlot('ID_FRONT', { status: 'UPLOADED', contentType: 'application/pdf', bytes: 100 })] } } })),
    )
    const user = await openDocuments(stored)
    await user.upload(screen.getByLabelText('Elegir archivo: Identificación del representante (frente)'), pdf())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Guardar y continuar' })).toBeDisabled())
    expect(screen.getByRole('button', { name: 'Anterior' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Continuar después' })).toBeDisabled()
    expect(stepButton(/Revisión/)).toBeDisabled()
    release()
    expect(await screen.findByText(/Recibido · PDF/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Guardar y continuar' })).toBeEnabled()
    expect(stepButton(/Revisión/)).toBeEnabled()
  })

  it('an expired tax certificate does not block moving between steps, only submitting', async () => {
    const stored = storedView(filledForm(), { documents: [documentSlot('TAX_STATUS_CERTIFICATE', { status: 'UPLOADED', issuedOn: '2025-01-01', contentType: 'application/pdf', bytes: 100 })] })
    const user = await openDocuments(stored)
    await user.click(screen.getByRole('button', { name: 'Anterior' }))
    expect(await screen.findByRole('heading', { name: 'Empleados' })).toBeInTheDocument()
  })

  it('checks the type and the tax certificate date in the app before asking for an upload', async () => {
    let requests = 0
    server.use(gateway.mutation('RequestStoreApplicationUpload', () => { requests++; return HttpResponse.json({ data: { requestStoreApplicationUpload: ticket } }) }))
    const user = await openDocuments(storedView(filledForm(), { documents: [documentSlot('ID_FRONT'), documentSlot('TAX_STATUS_CERTIFICATE')] }))
    const userNoFilter = userEvent.setup({ applyAccept: false })
    await userNoFilter.upload(screen.getByLabelText('Elegir archivo: Identificación del representante (frente)'), new File(['hola'], 'nota.txt', { type: 'text/plain' }))
    expect(await screen.findByText('Solo se aceptan archivos PDF, JPG o PNG.')).toBeInTheDocument()
    await user.upload(screen.getByLabelText('Elegir archivo: Constancia de situación fiscal'), pdf())
    expect(await screen.findByText('Escribe primero la fecha de emisión de la constancia.')).toBeInTheDocument()
    expect(requests).toBe(0)
  })

  it('a file the storage check rejects shows why and lets the applicant pick another', async () => {
    server.use(
      gateway.mutation('RequestStoreApplicationUpload', () => HttpResponse.json({ data: { requestStoreApplicationUpload: ticket } })),
      ...storage(),
      gateway.mutation('ConfirmStoreApplicationUpload', () => apiError({ code: 'UPLOAD_VERIFICATION_FAILED', reason: 'CONTENT_MISMATCH' })),
    )
    const user = await openDocuments(storedView(filledForm(), { documents: [documentSlot('ID_FRONT')] }))
    const input = screen.getByLabelText('Elegir archivo: Identificación del representante (frente)')
    await user.upload(input, pdf())
    expect(await screen.findByRole('alert')).toHaveTextContent('El archivo no parece un PDF válido. Elige otro archivo.')
    expect(input).toBeEnabled()
    expect(input).toHaveAttribute('aria-invalid', 'true')
  })

  it('says when document upload is not available', async () => {
    server.use(gateway.mutation('RequestStoreApplicationUpload', () => apiError({ code: 'SERVICE_UNAVAILABLE', service: 'STORE_APPLICATION_DOCUMENTS' })))
    const user = await openDocuments(storedView(filledForm(), { documents: [documentSlot('ID_FRONT')] }))
    await user.upload(screen.getByLabelText('Elegir archivo: Identificación del representante (frente)'), pdf())
    expect(await screen.findByRole('alert')).toHaveTextContent('La carga de documentos no está disponible por ahora.')
  })

  it('checks a field when it is left, without the list of everything to fix', async () => {
    const user = userEvent.setup()
    await openForm(storedView(filledForm()))
    const rfc = screen.getByLabelText(/^RFC/)
    await user.clear(rfc)
    await user.type(rfc, 'XX')
    expect(rfc).not.toHaveAttribute('aria-invalid')
    await user.tab()
    expect(rfc).toHaveAttribute('aria-invalid', 'true')
    expect(document.getElementById('sa-error-summary')).toBeNull()
    await user.type(rfc, '1')
    expect(rfc).not.toHaveAttribute('aria-invalid')
    await user.click(screen.getByRole('button', { name: 'Guardar y continuar' }))
    expect(errorSummary()).toBeInTheDocument()
    expect(rfc).toHaveFocus()
  })

  it('removes an uploaded document', async () => {
    const uploaded = documentSlot('ID_BACK', { status: 'UPLOADED', required: false, contentType: 'image/png', bytes: 1024, uploadedAt: '2026-12-08T10:00:00.000Z' })
    const stored = storedView(filledForm(), { documents: [uploaded] })
    server.use(gateway.mutation('RemoveStoreApplicationDocument', ({ variables }) => {
      expect(variables).toMatchObject({ kind: 'ID_BACK', branchIndex: null })
      return HttpResponse.json({ data: { removeStoreApplicationDocument: { ...stored, documents: [documentSlot('ID_BACK', { required: false })] } } })
    }))
    const user = await openDocuments(stored)
    expect(screen.getByText('Opcional')).toBeInTheDocument()
    const remove = screen.getByRole('button', { name: 'Quitar Identificación del representante (reverso)' })
    await user.click(remove)
    const dialog = screen.getByRole('alertdialog', { name: '¿Quitar Identificación del representante (reverso)?' })
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus()
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }))
    expect(remove).toHaveFocus()
    await user.click(remove)
    await user.click(screen.getByRole('button', { name: 'Eliminar archivo' }))
    expect(await screen.findByLabelText('Elegir archivo: Identificación del representante (reverso)')).toBeInTheDocument()
    expect(screen.getByText('Pendiente')).toBeInTheDocument()
  })

  it('warns before and after a person type change drops uploaded documents', async () => {
    const stored = storedView(filledForm(), { documents: [documentSlot('INCORPORATION_DEED', { status: 'UPLOADED', contentType: 'application/pdf', bytes: 2048 })] })
    server.use(gateway.mutation('SaveStoreApplicationDraft', () => HttpResponse.json({ data: { saveStoreApplicationDraft: {
      ...stored, documents: [], warnings: [{ code: 'DOCUMENTS_DROPPED', field: 'documents.INCORPORATION_DEED' }],
    } } })))
    const user = userEvent.setup()
    await openForm(stored)
    await user.click(screen.getByLabelText('Persona física'))
    await user.clear(screen.getByLabelText(/^RFC/))
    await user.type(screen.getByLabelText(/^RFC/), 'GODE561231GR8')
    expect(screen.getByText(/se borrarán los documentos ya cargados que solo aplican a personas morales: Acta constitutiva/)).toBeInTheDocument()
    await user.click(stepButton(/Documentos/))
    expect(await screen.findByText('Se borró el documento «Acta constitutiva» porque ya no aplica.')).toBeInTheDocument()
  })

  it('APPLICATION_INCOMPLETE marks the missing documents', async () => {
    const stored = storedView(filledForm(), {
      documents: [documentSlot('ID_FRONT', { status: 'UPLOADED' }), documentSlot('SANITARY_PERMIT', { branchIndex: 0, status: 'UPLOADED' })],
      consents: applicationView().consents.map(c => ({ ...c, acceptedVersion: LEGAL_VERSION, upToDate: true })),
    })
    server.use(gateway.mutation('SubmitStoreApplication', () => apiError({ code: 'APPLICATION_INCOMPLETE', fields: ['documents.SANITARY_PERMIT[0]'] })))
    const user = userEvent.setup()
    await openForm(stored)
    await user.click(stepButton(/Revisión/))
    await screen.findByRole('heading', { name: 'Revisión y consentimientos' })
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    expect(await screen.findByRole('heading', { name: 'Documentos' })).toBeInTheDocument()
    const input = screen.getByLabelText('Reemplazar archivo: Permiso sanitario · Centro')
    await waitFor(() => expect(input).toHaveFocus())
    expect(errorSummary()).toHaveTextContent('Permiso sanitario · Sucursal 1: Este dato es obligatorio.')
  })

  it('a required document still missing stops the submit in the app', async () => {
    let submits = 0
    const stored = storedView(filledForm(), {
      documents: [documentSlot('BANK_STATEMENT')],
      consents: applicationView().consents.map(c => ({ ...c, acceptedVersion: LEGAL_VERSION, upToDate: true })),
    })
    server.use(gateway.mutation('SubmitStoreApplication', () => { submits++; return apiError({ code: 'UNKNOWN' }) }))
    const user = userEvent.setup()
    await openForm(stored)
    await user.click(stepButton(/Revisión/))
    await screen.findByRole('heading', { name: 'Revisión y consentimientos' })
    await user.click(screen.getByRole('button', { name: 'Enviar solicitud' }))
    expect(await screen.findByRole('heading', { name: 'Documentos' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByLabelText('Elegir archivo: Carátula del estado de cuenta')).toHaveFocus())
    expect(submits).toBe(0)
  })
})
