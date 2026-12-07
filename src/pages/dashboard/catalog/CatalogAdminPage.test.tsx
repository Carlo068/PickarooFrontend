import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { HttpResponse } from 'msw'
import { beforeEach, expect, it } from 'vitest'
import { storeChoiceKey } from '../../../dashboard/storeChoice'
import { allStores, sessionHandler, storeSession } from '../../../test/auth'
import { categories, gateway, products } from '../../../test/fixtures'
import { renderApp } from '../../../test/render'
import { server } from '../../../test/server'

type PackageFixture = {
  id: string
  name: string
  description: string
  price: number
  imageUrl: string | null
  isActive: boolean
  availableStock: number
  alaCarteTotal: number
  savings: number
  store: (typeof allStores)[number]
  items: Array<{ productId: string; quantity: number; product: { id: string; name: string; imageUrl: string | null; isActive: boolean } }>
}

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

it('stores the media service URL when an admin replaces a product image', async () => {
  const user = userEvent.setup()
  let uploaded: Record<string, unknown> | undefined
  let updated: Record<string, unknown> | undefined
  const adminProduct = {
    ...products[0],
    description: '',
    unit: 'UNIDAD',
    isActive: true,
    discounts: [],
    store: allStores[0],
    category: categories[0],
  }

  server.use(
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
    gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories } })),
    gateway.query('AdminCatalogContent', () => HttpResponse.json({ data: { products: [adminProduct], packages: [], categories, commercialCollections: [], portfolios: [], homeBanners: [] } })),
    gateway.mutation('UploadCatalogImage', ({ variables }) => {
      uploaded = variables as Record<string, unknown>
      return HttpResponse.json({ data: { uploadCatalogImage: { url: 'https://media.test/products/apples.webp', publicId: 'pickaroo/products/apples' } } })
    }),
    gateway.mutation('UpdateProduct', ({ variables }) => {
      updated = variables as Record<string, unknown>
      return HttpResponse.json({ data: { updateProduct: { ...adminProduct, imageUrl: 'https://media.test/products/apples.webp' } } })
    }),
  )

  renderApp('/app/admin/catalogo')
  await screen.findByRole('heading', { name: 'Contenido de tienda' })
  await user.click(await screen.findByRole('button', { name: 'Editar' }))
  const form = screen.getByRole('heading', { name: 'Editar producto' }).closest('form')!
  await user.upload(form.querySelector<HTMLInputElement>('input[name="productImage"]')!, new File(['sample'], 'apples.png', { type: 'image/png' }))
  await user.click(within(form).getByRole('button', { name: 'Guardar cambios' }))

  await waitFor(() => expect(uploaded).toMatchObject({ storeId: 's1', dataUrl: expect.stringMatching(/^data:image\/png;base64,/) }))
  await waitFor(() => expect(updated).toMatchObject({
    id: 'p1',
    input: {
      name: 'Manzanas Rojas',
      categoryId: 'c1',
      imageUrl: 'https://media.test/products/apples.webp',
    },
  }))
  expect(await screen.findByText('Los cambios se guardaron.')).toBeInTheDocument()
})

it('reactivates a product and manages its scheduled discount', async () => {
  const user = userEvent.setup()
  let productActive = false
  let discounts: Array<{ id: string; percent: number; label: string | null; startsAt: string | null; endsAt: string | null; isCurrent: boolean }> = []
  let submitted: Record<string, unknown> | undefined
  const adminProduct = () => ({ ...products[0], description: '', unit: 'UNIDAD', isActive: productActive, discounts, store: allStores[0], category: categories[0] })
  server.use(
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
    gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories } })),
    gateway.query('AdminCatalogContent', () => HttpResponse.json({ data: { products: [adminProduct()], packages: [], categories, commercialCollections: [], portfolios: [], homeBanners: [] } })),
    gateway.mutation('SetProductActive', ({ variables }) => {
      productActive = Boolean(variables.active)
      return HttpResponse.json({ data: { setProductActive: { id: 'p1', isActive: productActive } } })
    }),
    gateway.mutation('AddProductDiscount', ({ variables }) => {
      submitted = variables.input as Record<string, unknown>
      discounts = [{ id: 'discount-1', ...(variables.input as Omit<(typeof discounts)[number], 'id' | 'isCurrent'>), isCurrent: false }]
      return HttpResponse.json({ data: { addProductDiscount: { id: 'p1', discounts } } })
    }),
    gateway.mutation('RemoveProductDiscount', () => {
      discounts = []
      return HttpResponse.json({ data: { removeProductDiscount: { id: 'p1', discounts } } })
    }),
  )

  renderApp('/app/admin/catalogo')
  await screen.findByRole('heading', { name: 'Contenido de tienda' })
  await user.click(await screen.findByRole('button', { name: 'Reactivar' }))
  expect(await screen.findByText('El contenido volvió a activarse.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Editar' }))
  await screen.findByRole('heading', { name: 'Descuentos de Manzanas Rojas' })
  await user.type(screen.getByLabelText('Descuento (%)'), '15')
  await user.type(screen.getByLabelText('Etiqueta de la promoción'), 'Fin de semana')
  await user.type(screen.getByLabelText('Empieza (hora local)'), '2026-12-06T10:00')
  await user.type(screen.getByLabelText('Termina (hora local)'), '2026-12-08T22:00')
  await user.click(screen.getByRole('button', { name: 'Agregar descuento' }))

  await waitFor(() => expect(submitted).toMatchObject({ percent: 15, label: 'Fin de semana' }))
  expect(submitted?.startsAt).toEqual(expect.any(String))
  expect(submitted?.endsAt).toEqual(expect.any(String))
  expect(await screen.findByText('Se agregó el descuento.')).toBeInTheDocument()
  expect(await screen.findByText('Programado o vencido')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Quitar descuento' }))
  expect(await screen.findByText('Se quitó el descuento.')).toBeInTheDocument()
})

it('creates a store-scoped bundle with quantities and supports deactivation and reactivation', async () => {
  const user = userEvent.setup()
  let packageList: PackageFixture[] = []
  let submitted: Record<string, unknown> | undefined
  let updated: Record<string, unknown> | undefined
  const packageProducts = [
    { ...products[0], description: '', unit: 'UNIDAD', isActive: true, discounts: [], store: allStores[0], category: categories[0] },
    { ...products[0], id: 'p4', name: 'Peras', description: '', unit: 'KG', isActive: true, discounts: [], store: allStores[0], category: categories[0] },
  ]
  server.use(
    sessionHandler('admin'),
    gateway.query('Stores', () => HttpResponse.json({ data: { stores: allStores } })),
    gateway.query('StorefrontCategories', () => HttpResponse.json({ data: { categories } })),
    gateway.query('AdminCatalogContent', () => HttpResponse.json({ data: { products: packageProducts, packages: packageList, categories, commercialCollections: [], portfolios: [], homeBanners: [] } })),
    gateway.mutation('CreatePackage', ({ variables }) => {
      submitted = variables.input as Record<string, unknown>
      const input = submitted as { name: string; description: string; price: number; imageUrl: string | null; items: Array<{ productId: string; quantity: number }>; storeId: string }
      packageList = [{ id: 'bundle-1', ...input, isActive: true, availableStock: 4, alaCarteTotal: 120, savings: 20, store: allStores[0], items: input.items.map(item => ({ ...item, product: packageProducts.find(product => product.id === item.productId)! })) }]
      return HttpResponse.json({ data: { createPackage: { id: 'bundle-1', name: input.name, description: input.description, price: input.price, imageUrl: null, isActive: true, availableStock: 4, store: allStores[0], items: input.items.map(item => ({ ...item, product: { id: item.productId, name: 'Producto' } })) } } })
    }),
    gateway.mutation('SetPackageActive', ({ variables }) => {
      packageList = packageList.map(item => item.id === variables.id ? { ...item, isActive: variables.active } : item)
      return HttpResponse.json({ data: { setPackageActive: { id: 'bundle-1', isActive: Boolean(variables.active) } } })
    }),
    gateway.mutation('UpdatePackage', ({ variables }) => {
      updated = variables.input as Record<string, unknown>
      const input = variables.input as { name?: string; description?: string; price?: number; imageUrl?: string | null; items?: Array<{ productId: string; quantity: number }> }
      packageList = packageList.map(item => item.id === variables.id ? { ...item, ...input, items: input.items?.map(line => ({ ...line, product: packageProducts.find(product => product.id === line.productId)! })) ?? item.items } : item)
      const item = packageList[0]
      return HttpResponse.json({ data: { updatePackage: { id: 'bundle-1', name: item.name, description: item.description, price: item.price, imageUrl: item.imageUrl, isActive: item.isActive, availableStock: item.availableStock, store: item.store, items: item.items } } })
    }),
  )

  renderApp('/app/admin/catalogo')
  await screen.findByRole('heading', { name: 'Contenido de tienda' })
  await user.click(screen.getByRole('button', { name: 'Paquetes' }))
  await user.type(screen.getByLabelText('Nombre'), 'Parrillada Pickaroo')
  await user.type(screen.getByLabelText('Descripción'), 'Selección de temporada')
  await user.type(screen.getByLabelText('Precio'), '100')
  await user.selectOptions(screen.getByLabelText('Productos del paquete'), 'p1')
  await user.click(screen.getByRole('button', { name: 'Agregar producto' }))
  await user.selectOptions(screen.getByLabelText('Productos del paquete'), 'p4')
  await user.click(screen.getByRole('button', { name: 'Agregar producto' }))
  await user.clear(screen.getByLabelText('Cantidad de Manzanas Rojas'))
  await user.type(screen.getByLabelText('Cantidad de Manzanas Rojas'), '2')
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

  await waitFor(() => expect(submitted).toMatchObject({ storeId: 's1', isActive: true, items: [{ productId: 'p1', quantity: 2 }, { productId: 'p4', quantity: 1 }] }))
  expect(await screen.findByText('Los cambios se guardaron.')).toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Retirar' }))
  expect(await screen.findByText('El contenido se retiró y se conservó para el historial.')).toBeInTheDocument()
  await user.click(await screen.findByRole('button', { name: 'Reactivar' }))
  expect(await screen.findByText('El contenido volvió a activarse.')).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Editar' }))
  await user.clear(screen.getByLabelText('Nombre'))
  await user.type(screen.getByLabelText('Nombre'), 'Parrillada Familiar')
  await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
  await waitFor(() => expect(updated).toMatchObject({ name: 'Parrillada Familiar', items: [{ productId: 'p1', quantity: 2 }, { productId: 'p4', quantity: 1 }] }))
})
