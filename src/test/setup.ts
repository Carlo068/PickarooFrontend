import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest'
import i18n from '../i18n'
import { server } from './server'
import { gateway } from './fixtures'
import { HttpResponse } from 'msw'

// Lazy-loaded pages take longer than the 1s default on a cold or busy machine.
configure({ asyncUtilTimeout: 5000 })

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
beforeEach(async () => {
  window.localStorage.clear()
  window.sessionStorage.clear()
  server.use(
    gateway.mutation('RefreshSession', () => HttpResponse.json({ errors: [{ message: 'refresh rejected', extensions: { code: 'INVALID_REFRESH_TOKEN' } }] })),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: [] } })),
    gateway.query('AdminCatalogContent', () => HttpResponse.json({ data: { products: [], categories: [], commercialCollections: [], portfolios: [], homeBanners: [] } })),
    gateway.query('PendingStoreApplicationsCount', () => HttpResponse.json({ data: { pendingStoreApplicationsCount: 0 } })),
    gateway.query('ShopperLists', () => HttpResponse.json({ data: { shoppingLists: [] } })),
  )
  await i18n.changeLanguage('es')
})
afterEach(() => {
  cleanup()
  server.resetHandlers()
})
afterAll(() => server.close())
