import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { storeChoiceKey } from '../../../dashboard/storeChoice'
import { allStores, sessionHandler, storeSession } from '../../../test/auth'
import { categories, gateway, products } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

beforeEach(() => {
  storeSession()
  window.localStorage.setItem(storeChoiceKey('u4'), 's1')
})

it('saves an uploaded one-image banner with a selected product CTA', async () => {
  const user = userEvent.setup()
  let submitted: Record<string, unknown> | undefined
  server.use(
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
    gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories } })),
    gateway.query('AdminCatalogContent', () => HttpResponse.json({ data: { products: [{ ...products[0], description: '', unit: 'UNIDAD', isActive: true }], categories, commercialCollections: [], portfolios: [], homeBanners: [] } })),
    gateway.mutation('UploadCatalogImage', () => HttpResponse.json({ data: { uploadCatalogImage: { url: 'https://media.test/banner.webp', publicId: 'pickaroo/banner' } } })),
    gateway.mutation('SaveHomeBanner', ({ variables }) => {
      submitted = variables.input as Record<string, unknown>
      return HttpResponse.json({ data: { saveHomeBanner: { id: 'banner-1', slot: 1, isActive: true } } })
    }),
  )

  renderApp('/app/admin/catalogo')
  await screen.findByRole('heading', { name: 'Contenido de tienda' })
  await user.click(screen.getByRole('button', { name: 'Banners de inicio' }))
  const slot = screen.getAllByRole('article')[0]
  await user.click(within(slot).getByRole('button', { name: 'Agregar' }))
  const form = screen.getByRole('heading', { name: 'Configurar banner' }).closest('form')!
  await user.upload(within(form).getByLabelText('Imagen'), new File(['sample'], 'banner.png', { type: 'image/png' }))
  await user.type(within(form).getByLabelText('Descripción accesible de la imagen'), 'Promoción de fruta')
  await user.type(within(form).getByLabelText('Texto del botón'), 'Comprar fruta')
  await user.selectOptions(within(form).getByLabelText('Tipo de destino'), 'PRODUCT')
  await user.selectOptions(within(form).getByLabelText('Destino'), products[0].id)
  await user.click(within(form).getByRole('button', { name: 'Guardar cambios' }))

  await waitFor(() => expect(submitted).toBeDefined())
  expect(await screen.findByText('Los cambios se guardaron.')).toBeInTheDocument()
  await waitFor(() => expect(submitted).toMatchObject({
    slot: 1,
    storeId: 's1',
    imageUrl: 'https://media.test/banner.webp',
    imageAlt: 'Promoción de fruta',
    actionLabel: 'Comprar fruta',
    productId: products[0].id,
    collectionId: null,
  }))
})
