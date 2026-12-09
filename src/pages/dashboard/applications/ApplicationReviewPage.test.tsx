import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { delay, HttpResponse } from 'msw'
import { beforeEach, expect, it, vi } from 'vitest'
import { errorResponse, sessionHandler, storeSession } from '../../../test/auth'
import { gateway } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

const summary = (overrides: Record<string, unknown> = {}) => ({
  __typename: 'StoreApplicationSummary', id: 'a1', status: 'SUBMITTED', applicantEmail: 'ana@tienda.test', tradeName: 'Abarrotes Ana', legalName: 'Ana Pérez SA',
  rfc: 'PEAA800101ABC', personType: 'MORAL', branchCount: 2, employeeCount: 1, reviewer: null,
  submittedAt: '2026-12-01T16:00:00.000Z', createdAt: '2026-11-30T16:00:00.000Z', updatedAt: '2026-12-01T16:00:00.000Z', ...overrides,
})

const address = { __typename: 'MexicanAddress', street: 'Calle Roble', exteriorNumber: '12', interiorNumber: null, neighborhood: 'Centro', municipality: 'Chihuahua', state: 'CHH', postalCode: '31000' }

function review(overrides: Record<string, unknown> = {}) {
  return {
    __typename: 'StoreApplicationReview', id: 'a1', status: 'SUBMITTED', applicantEmail: 'ana@tienda.test',
    submittedAt: '2026-12-01T16:00:00.000Z', createdAt: '2026-11-30T16:00:00.000Z', updatedAt: '2026-12-01T16:00:00.000Z', reviewer: null,
    statusHistory: [
      { __typename: 'StoreApplicationReviewStatusChange', status: 'DRAFT', at: '2026-11-30T16:00:00.000Z', reason: null, actorId: null, actorName: null, reasons: [] },
      { __typename: 'StoreApplicationReviewStatusChange', status: 'SUBMITTED', at: '2026-12-01T16:00:00.000Z', reason: null, actorId: null, actorName: null, reasons: [] },
    ],
    company: {
      __typename: 'StoreApplicationCompany', personType: 'MORAL', legalName: 'Ana Pérez SA', tradeName: 'Abarrotes Ana', rfc: 'PEAA800101ABC', taxRegime: '601',
      fiscalAddress: address, invoiceEmail: 'facturas@tienda.test', scianCode: '461110', website: null, socialLinks: [],
      incorporationDeed: { __typename: 'IncorporationDeed', deedNumber: '4410', notaryName: 'Lic. Soto', notaryNumber: '12', date: '2020-05-04', mercantileFolio: 'F-77' },
    },
    legalRepresentative: {
      __typename: 'StoreApplicationRepresentative', firstName: 'Ana', lastName: 'Pérez', secondLastName: null, curp: 'PEAA800101MCHRRN09', birthDate: '1980-01-01',
      position: 'Administradora', email: 'ana@tienda.test', mobilePhone: '6141234567',
      idDocument: { __typename: 'MaskedIdDocument', type: 'INE', numberMasked: '****6789' }, powerOfAttorney: null,
    },
    branches: [
      { __typename: 'StoreApplicationBranch', name: 'Centro', phone: '6140000001', pickupEnabled: true, deliveryEnabled: false, deliveryFee: null, freeDeliveryThreshold: null,
        address: { ...address, __typename: 'BranchAddress', lat: null, lng: null }, weeklySchedule: [{ __typename: 'WeeklyScheduleEntry', dayOfWeek: 1, open: '08:00', close: '20:00' }],
        sanitaryPermit: { __typename: 'SanitaryPermit', type: 'COFEPRIS_NOTICE', number: 'COF-1' } },
      { __typename: 'StoreApplicationBranch', name: 'Norte', phone: '6140000002', pickupEnabled: true, deliveryEnabled: true, deliveryFee: 20, freeDeliveryThreshold: 300,
        address: { ...address, __typename: 'BranchAddress', lat: null, lng: null }, weeklySchedule: [], sanitaryPermit: { __typename: 'SanitaryPermit', type: 'MUNICIPAL_LICENSE', number: 'LIC-2' } },
    ],
    bank: { __typename: 'StoreApplicationBank', bankName: 'BBVA', clabeMasked: '**************1234', accountHolder: 'Ana Pérez SA', resolvedBank: { __typename: 'ResolvedBank', code: '012', name: 'BBVA México' } },
    employees: [{ __typename: 'StoreApplicationEmployee', name: 'Luis Gómez', email: 'luis@tienda.test', phone: '6149999999', role: 'MANAGER', branchIndexes: [0, 1], vehicleType: null, driverLicenseNumber: null }],
    consents: [{ __typename: 'StoreApplicationConsent', kind: 'PRIVACY_NOTICE', currentVersion: '1', acceptedVersion: '1', acceptedAt: '2026-12-01T15:00:00.000Z', upToDate: true }],
    documents: [
      { __typename: 'StoreApplicationDocumentSlot', kind: 'TAX_STATUS_CERTIFICATE', branchIndex: null, status: 'UPLOADED', required: true, contentType: 'application/pdf', bytes: 204800, issuedOn: '2026-11-20', uploadedAt: '2026-12-01T15:30:00.000Z' },
      { __typename: 'StoreApplicationDocumentSlot', kind: 'SANITARY_PERMIT', branchIndex: 1, status: 'MISSING', required: true, contentType: null, bytes: null, issuedOn: null, uploadedAt: null },
    ],
    warnings: [{ __typename: 'StoreApplicationWarning', code: 'RFC_ALREADY_APPROVED', field: 'company.rfc' }],
    approval: null,
    ...overrides,
  }
}

beforeEach(() => storeSession())

function open(path: string, ...handlers: Parameters<typeof server.use>) {
  server.use(sessionHandler('admin'), ...handlers)
  return renderApp(path)
}

/** The message the API sends in Spanish: it must never reach the screen. */
const API_MESSAGE = 'Mensaje interno del API'

it('lists applications with status and search filters, and shows the pending counter in the menu', async () => {
  const user = userEvent.setup()
  const seen: Array<Record<string, unknown>> = []
  open('/app/admin/solicitudes',
    gateway.query('PendingStoreApplicationsCount', () => HttpResponse.json({ data: { pendingStoreApplicationsCount: 3 } })),
    gateway.query('StoreApplications', ({ variables }) => {
      seen.push(variables)
      return HttpResponse.json({ data: { storeApplications: { __typename: 'StoreApplicationPage', total: 1, items: [summary()] } } })
    }))

  const link = await screen.findByRole('link', { name: 'Abarrotes Ana' })
  expect(link).toHaveAttribute('href', '/app/admin/solicitudes/a1')
  expect(screen.getByText('PEAA800101ABC')).toBeInTheDocument()
  expect(screen.getByText('ana@tienda.test')).toBeInTheDocument()
  expect(screen.getByText('1 solicitud')).toBeInTheDocument()
  expect((await screen.findAllByLabelText('3 solicitudes pendientes')).length).toBeGreaterThan(0)
  expect(seen[0]).toMatchObject({ status: null, search: null, limit: 20, offset: 0 })

  await user.selectOptions(screen.getByLabelText('Estado'), 'IN_REVIEW')
  await waitFor(() => expect(seen.at(-1)).toMatchObject({ status: 'IN_REVIEW', offset: 0 }))
  await user.type(screen.getByLabelText('Buscar'), ' PEAA8 ')
  await user.click(screen.getByRole('button', { name: 'Buscar' }))
  await waitFor(() => expect(seen.at(-1)).toMatchObject({ status: 'IN_REVIEW', search: 'PEAA8' }))
})

it('shows an error by its code, never the API message, when the list fails', async () => {
  open('/app/admin/solicitudes', gateway.query('StoreApplications', () => errorResponse('FORBIDDEN', { reason: 'PERMISSION_REQUIRED' })))
  expect(await screen.findByText('Tu cuenta no tiene el permiso necesario para hacer esto.')).toBeInTheDocument()
  expect(screen.queryByText(API_MESSAGE)).not.toBeInTheDocument()
})

it('shows every section with RFC, CURP and phone in full and CLABE and ID masked, plus warnings and history', async () => {
  open('/app/admin/solicitudes/a1', gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: review() } })))

  expect(await screen.findByRole('heading', { name: 'Abarrotes Ana' })).toBeInTheDocument()
  for (const text of ['PEAA800101ABC', 'PEAA800101MCHRRN09', '6141234567', '**************1234']) expect(screen.getByText(text)).toBeInTheDocument()
  expect(screen.getByText(/\*\*\*\*6789/)).toBeInTheDocument()
  for (const name of ['Empresa', 'Representante legal', 'Sucursales', 'Datos bancarios', 'Empleados', 'Consentimientos']) {
    expect(screen.getByRole('heading', { name })).toBeInTheDocument()
  }
  expect(screen.getByText('Otra solicitud aprobada tiene el mismo RFC.')).toBeInTheDocument()
  const history = screen.getByRole('region', { name: 'Historial de estados' })
  expect(within(history).getByText('Borrador')).toBeInTheDocument()
  expect(within(history).getAllByText('Por el solicitante')).toHaveLength(2)
  // Submitted: only "take it" is offered.
  expect(screen.getByRole('button', { name: 'Tomar en revisión' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument()
})

it('keeps a local checklist with one COFEPRIS or license item per branch', async () => {
  const user = userEvent.setup()
  open('/app/admin/solicitudes/a1', gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: review() } })))
  await screen.findByRole('heading', { name: 'Abarrotes Ana' })

  const boxes = screen.getAllByRole('checkbox')
  expect(boxes).toHaveLength(5)
  expect(screen.getByLabelText('COFEPRIS o licencia municipal vigente: Norte')).toBeInTheDocument()
  expect(screen.getByText('0 de 5 verificados')).toBeInTheDocument()
  await user.click(screen.getByLabelText('El RFC coincide con la constancia de situación fiscal'))
  expect(screen.getByText('1 de 5 verificados')).toBeInTheDocument()
})

it('takes an application into review and then offers the decisions', async () => {
  const user = userEvent.setup()
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: review() } })),
    gateway.mutation('StartStoreApplicationReview', ({ variables }) => {
      expect(variables).toEqual({ id: 'a1' })
      return HttpResponse.json({ data: { startStoreApplicationReview: review({ status: 'IN_REVIEW', reviewer: { __typename: 'StoreApplicationReviewer', id: 'u4', name: 'Rosa Admin' } }) } })
    }))

  await user.click(await screen.findByRole('button', { name: 'Tomar en revisión' }))
  expect(await screen.findByRole('button', { name: 'Pedir cambios' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Rechazar' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Aprobar' })).toBeInTheDocument()
  expect(screen.getByText(/Revisor: Rosa Admin/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Tomar en revisión' })).not.toBeInTheDocument()
})

it('reloads the application and shows the code text when it is no longer in the expected status', async () => {
  const user = userEvent.setup()
  let loads = 0
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => {
      loads += 1
      return HttpResponse.json({ data: { storeApplication: review(loads > 1 ? { status: 'IN_REVIEW' } : {}) } })
    }),
    gateway.mutation('StartStoreApplicationReview', () => errorResponse('APPLICATION_INVALID_TRANSITION', { from: 'IN_REVIEW', to: 'IN_REVIEW' })))

  await user.click(await screen.findByRole('button', { name: 'Tomar en revisión' }))
  expect(await screen.findByText('La solicitud cambió de estado mientras la veías. La actualizamos.')).toBeInTheDocument()
  expect(await screen.findByRole('button', { name: 'Aprobar' })).toBeInTheDocument()
  expect(screen.queryByText(API_MESSAGE)).not.toBeInTheDocument()
})

it('opens a document through a fresh signed URL on every click and never shows or keeps the URL', async () => {
  const user = userEvent.setup()
  const tab = { opener: 'x', location: { href: '' }, close: vi.fn() }
  const openSpy = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  let calls = 0
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: review() } })),
    gateway.query('StoreApplicationDocumentUrl', ({ variables }) => {
      calls += 1
      expect(variables).toEqual({ id: 'a1', kind: 'TAX_STATUS_CERTIFICATE', branchIndex: null })
      return HttpResponse.json({ data: { storeApplicationDocumentUrl: { __typename: 'StoreApplicationDocumentUrl', url: `https://files.test/signed-${calls}`, expiresAt: '2026-12-08T12:05:00.000Z' } } })
    }))

  const view = await screen.findByRole('button', { name: 'Ver documento: Constancia de situación fiscal' })
  expect(screen.queryByRole('button', { name: /Ver documento: Permiso sanitario/ })).not.toBeInTheDocument()
  await user.click(view)
  await waitFor(() => expect(tab.location.href).toBe('https://files.test/signed-1'))
  expect(tab.opener).toBeNull()
  await user.click(view)
  await waitFor(() => expect(tab.location.href).toBe('https://files.test/signed-2'))
  expect(calls).toBe(2)
  expect(document.body.textContent).not.toContain('files.test')
  openSpy.mockRestore()
})

it('closes the blank tab and shows the code text when the document cannot be opened', async () => {
  const user = userEvent.setup()
  const tab = { opener: 'x', location: { href: '' }, close: vi.fn() }
  const openSpy = vi.spyOn(window, 'open').mockReturnValue(tab as unknown as Window)
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: review() } })),
    gateway.query('StoreApplicationDocumentUrl', () => errorResponse('SERVICE_UNAVAILABLE', { service: 'STORE_APPLICATION_DOCUMENTS' })))

  await user.click(await screen.findByRole('button', { name: 'Ver documento: Constancia de situación fiscal' }))
  expect(await screen.findByText('El servicio no está disponible por ahora. Intenta de nuevo en unos minutos.')).toBeInTheDocument()
  expect(tab.close).toHaveBeenCalled()
  expect(tab.location.href).toBe('')
  openSpy.mockRestore()
})

const inReview = () => review({ status: 'IN_REVIEW', reviewer: { __typename: 'StoreApplicationReviewer', id: 'u4', name: 'Rosa Admin' } })

it('requests changes with reasons per section and requires a message for each', async () => {
  const user = userEvent.setup()
  let sent: Record<string, unknown> | null = null
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: inReview() } })),
    gateway.mutation('RequestStoreApplicationChanges', ({ variables }) => {
      sent = variables
      return HttpResponse.json({ data: { requestStoreApplicationChanges: review({ status: 'CHANGES_REQUESTED' }) } })
    }))

  await user.click(await screen.findByRole('button', { name: 'Pedir cambios' }))
  const dialog = await screen.findByRole('dialog', { name: 'Pedir cambios' })
  await user.click(within(dialog).getByRole('button', { name: 'Enviar solicitud de cambios' }))
  expect(within(dialog).getByText('Escribe el motivo.')).toBeInTheDocument()
  expect(sent).toBeNull()

  await user.selectOptions(within(dialog).getByLabelText('Sección'), 'BANK')
  await user.type(within(dialog).getByLabelText('Campo (opcional)'), 'bank.clabe')
  await user.type(within(dialog).getByLabelText('Qué debe cambiar'), 'La CLABE no es de la empresa')
  await user.click(within(dialog).getByRole('button', { name: 'Agregar otro motivo' }))
  await user.type(within(dialog).getAllByLabelText('Qué debe cambiar')[1], 'Sube la constancia vigente')
  await user.click(within(dialog).getByRole('button', { name: 'Enviar solicitud de cambios' }))

  await waitFor(() => expect(sent).toEqual({ id: 'a1', reasons: [
    { section: 'BANK', field: 'bank.clabe', message: 'La CLABE no es de la empresa' },
    { section: 'COMPANY', field: null, message: 'Sube la constancia vigente' },
  ] }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument()
})

it('rejects only with a reason', async () => {
  const user = userEvent.setup()
  let sent: Record<string, unknown> | null = null
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: inReview() } })),
    gateway.mutation('RejectStoreApplication', ({ variables }) => {
      sent = variables
      return HttpResponse.json({ data: { rejectStoreApplication: review({ status: 'REJECTED' }) } })
    }))

  await user.click(await screen.findByRole('button', { name: 'Rechazar' }))
  const dialog = await screen.findByRole('dialog', { name: 'Rechazar solicitud' })
  await user.click(within(dialog).getByRole('button', { name: 'Rechazar solicitud' }))
  expect(within(dialog).getByText('Escribe el motivo.')).toBeInTheDocument()
  expect(sent).toBeNull()
  await user.type(within(dialog).getByLabelText('Motivo del rechazo'), 'El RFC no existe')
  await user.click(within(dialog).getByRole('button', { name: 'Rechazar solicitud' }))
  await waitFor(() => expect(sent).toEqual({ id: 'a1', reason: 'El RFC no existe' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(screen.getByText('Rechazada', { selector: 'span' })).toBeInTheDocument()
})

it('summarises what approving creates and then shows the result notices', async () => {
  const user = userEvent.setup()
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: inReview() } })),
    gateway.mutation('ApproveStoreApplication', ({ variables }) => {
      expect(variables).toEqual({ id: 'a1' })
      return HttpResponse.json({ data: { approveStoreApplication: {
        __typename: 'StoreApprovalResult', storeIds: ['s1', 's2'], ownerUserId: 'o1', provisioningComplete: true,
        notices: [
          { __typename: 'StoreProvisioningNotice', code: 'OWNER_EXISTING_ACCOUNT', email: 'ana@tienda.test', role: 'OWNER' },
          { __typename: 'StoreProvisioningNotice', code: 'EMAIL_DELIVERY_FAILED', email: 'luis@tienda.test', role: 'MANAGER' },
        ],
        application: review({ status: 'APPROVED', approval: { __typename: 'StoreApplicationApproval', startedAt: '2026-12-02T10:00:00.000Z', completedAt: '2026-12-02T10:00:01.000Z', complete: true, storeIds: ['s1', 's2'], ownerUserId: 'o1', ownerExistingAccount: true } }),
      } } })
    }))

  await user.click(await screen.findByRole('button', { name: 'Aprobar' }))
  const dialog = await screen.findByRole('dialog', { name: 'Aprobar solicitud' })
  expect(within(dialog).getByText(/2 sucursales/)).toBeInTheDocument()
  expect(within(dialog).getByText(/La cuenta OWNER de Ana Pérez \(ana@tienda.test\)/)).toBeInTheDocument()
  expect(within(dialog).getByText(/1 invitación a empleado/)).toBeInTheDocument()
  expect(within(dialog).getByText(/1 aviso en la solicitud/)).toBeInTheDocument()
  await user.click(within(dialog).getByRole('button', { name: 'Aprobar y crear' }))

  expect(await screen.findByText('Solicitud aprobada: se crearon 2 sucursales.')).toBeInTheDocument()
  expect(screen.getByText(/El correo del propietario \(ana@tienda.test\) ya tenía cuenta/)).toBeInTheDocument()
  expect(screen.getByText('No se pudo enviar el correo a luis@tienda.test. Hay que reenviar su invitación.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument()
})

it('says which account clashed when approving fails with EMAIL_ALREADY_REGISTERED, without the API message', async () => {
  const user = userEvent.setup()
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: inReview() } })),
    gateway.mutation('ApproveStoreApplication', () => errorResponse('EMAIL_ALREADY_REGISTERED', { field: 'employees[0].email' })))

  await user.click(await screen.findByRole('button', { name: 'Aprobar' }))
  await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Aprobar y crear' }))
  expect(await screen.findByText(/El correo del empleado 1 pertenece a una cuenta desactivada/)).toBeInTheDocument()
  expect(screen.queryByText(API_MESSAGE)).not.toBeInTheDocument()
})

it('shows the code text when the application does not exist', async () => {
  open('/app/admin/solicitudes/nope', gateway.query('StoreApplicationReview', () => errorResponse('APPLICATION_NOT_FOUND', { id: 'nope' })))
  expect(await screen.findByText('La solicitud ya no existe.')).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Volver a la lista' })).toHaveAttribute('href', '/app/admin/solicitudes')
  expect(screen.queryByText(API_MESSAGE)).not.toBeInTheDocument()
})

it('offers to finish an approval that was left half done', async () => {
  open('/app/admin/solicitudes/a1', gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: review({
    status: 'APPROVED', approval: { __typename: 'StoreApplicationApproval', startedAt: '2026-12-02T10:00:00.000Z', completedAt: null, complete: false, storeIds: ['s1'], ownerUserId: null, ownerExistingAccount: false },
  }) } })))
  expect(await screen.findByRole('button', { name: 'Completar el alta' })).toBeInTheDocument()
})

it('blocks a direct visit to an application without the review permission', async () => {
  server.use(sessionHandler('staff'))
  renderApp('/app/admin/solicitudes/a1')
  expect(await screen.findByText('No tienes permiso para ver esta página')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Abarrotes Ana' })).not.toBeInTheDocument()
})

it('keeps the stale-status message visible after the reload brings a status without actions', async () => {
  const user = userEvent.setup()
  let loads = 0
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => {
      loads += 1
      return HttpResponse.json({ data: { storeApplication: review(loads > 1 ? { status: 'REJECTED' } : { status: 'IN_REVIEW' }) } })
    }),
    gateway.mutation('RejectStoreApplication', () => errorResponse('APPLICATION_INVALID_TRANSITION', { from: 'REJECTED', to: 'REJECTED' })))

  await user.click(await screen.findByRole('button', { name: 'Rechazar' }))
  const dialog = await screen.findByRole('dialog')
  await user.type(within(dialog).getByLabelText('Motivo del rechazo'), 'Duplicada')
  await user.click(within(dialog).getByRole('button', { name: 'Rechazar solicitud' }))
  expect(await screen.findByText('La solicitud cambió de estado mientras la veías. La actualizamos.')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Aprobar' })).not.toBeInTheDocument())
  expect(screen.getByText('La solicitud cambió de estado mientras la veías. La actualizamos.')).toBeInTheDocument()
})

it('keeps the newest known status when the reload fails', async () => {
  const user = userEvent.setup()
  let loads = 0
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => {
      loads += 1
      return loads === 1 ? HttpResponse.json({ data: { storeApplication: review() } }) : errorResponse('SERVICE_UNAVAILABLE')
    }),
    gateway.mutation('StartStoreApplicationReview', () => HttpResponse.json({ data: { startStoreApplicationReview: inReview() } })),
    gateway.mutation('RejectStoreApplication', () => errorResponse('APPLICATION_INVALID_TRANSITION', { from: 'APPROVED', to: 'REJECTED' })))

  await user.click(await screen.findByRole('button', { name: 'Tomar en revisión' }))
  await user.click(await screen.findByRole('button', { name: 'Rechazar' }))
  const dialog = await screen.findByRole('dialog')
  await user.type(within(dialog).getByLabelText('Motivo del rechazo'), 'Duplicada')
  await user.click(within(dialog).getByRole('button', { name: 'Rechazar solicitud' }))
  await waitFor(() => expect(loads).toBe(2))
  expect(await screen.findByRole('button', { name: 'Aprobar' })).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Tomar en revisión' })).not.toBeInTheDocument()
})

it('disables the approve confirmation while the request is in flight', async () => {
  const user = userEvent.setup()
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: inReview() } })),
    gateway.mutation('ApproveStoreApplication', async () => {
      await delay(300)
      return errorResponse('SERVICE_UNAVAILABLE')
    }))
  await user.click(await screen.findByRole('button', { name: 'Aprobar' }))
  const dialog = await screen.findByRole('dialog')
  await user.click(within(dialog).getByRole('button', { name: 'Aprobar y crear' }))
  const sending = await within(dialog).findByRole('button', { name: 'Enviando…' })
  expect(sending).toBeDisabled()
  expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled()
  await user.keyboard('{Escape}')
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('moves focus into the dialog, traps Tab, closes with Escape and returns focus to the trigger', async () => {
  const user = userEvent.setup()
  open('/app/admin/solicitudes/a1', gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: inReview() } })))
  const trigger = await screen.findByRole('button', { name: 'Rechazar' })
  await user.click(trigger)
  const dialog = await screen.findByRole('dialog')
  expect(dialog).toContainElement(document.activeElement as HTMLElement)
  for (let i = 0; i < 5; i += 1) {
    await user.tab()
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  }
  await user.keyboard('{Escape}')
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(trigger).toHaveFocus()
})

it('opens the URL in a new window when the blank tab was blocked, and refuses a URL that is not https', async () => {
  const user = userEvent.setup()
  const openSpy = vi.spyOn(window, 'open').mockReturnValue(null)
  let url = 'https://files.test/signed'
  open('/app/admin/solicitudes/a1',
    gateway.query('StoreApplicationReview', () => HttpResponse.json({ data: { storeApplication: review() } })),
    gateway.query('StoreApplicationDocumentUrl', () => HttpResponse.json({ data: { storeApplicationDocumentUrl: { __typename: 'StoreApplicationDocumentUrl', url, expiresAt: '2026-12-08T12:05:00.000Z' } } })))
  const view = await screen.findByRole('button', { name: 'Ver documento: Constancia de situación fiscal' })
  await user.click(view)
  await waitFor(() => expect(openSpy).toHaveBeenCalledWith('https://files.test/signed', '_blank', 'noopener,noreferrer'))

  url = 'javascript:alert(1)'
  openSpy.mockClear()
  await user.click(view)
  expect(await screen.findByText('No se pudo abrir el documento: el enlace no es seguro.')).toBeInTheDocument()
  expect(openSpy).toHaveBeenCalledTimes(1)
  openSpy.mockRestore()
})
