import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import i18n from '../i18n'
import { server } from './server'
import { gateway } from './fixtures'
import { HttpResponse } from 'msw'

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(async () => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  server.use(gateway.mutation('RefreshSession', () => HttpResponse.json({ errors: [{ message: 'refresh rejected', extensions: { code: 'INVALID_REFRESH_TOKEN' } }] })))
  await i18n.changeLanguage('es')
})
afterEach(() => {
  cleanup()
  server.resetHandlers()
})
afterAll(() => server.close())
