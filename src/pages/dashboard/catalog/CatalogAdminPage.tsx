import { useMutation, useQuery } from '@apollo/client/react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useCurrentStore } from '../../../dashboard/useCurrentStore'
import { errorMessage } from '../../../graphql/errors'
import {
  AdminCatalogContentQuery,
  AddProductDiscountMutation,
  CreatePackageMutation,
  CreateCommercialCollectionMutation,
  CreatePortfolioMutation,
  CreateProductMutation,
  SaveHomeBannerMutation,
  SetCommercialCollectionActiveMutation,
  SetHomeBannerActiveMutation,
  SetPackageActiveMutation,
  SetPortfolioActiveMutation,
  SetProductActiveMutation,
  UpdateCommercialCollectionMutation,
  UpdatePackageMutation,
  UpdatePortfolioMutation,
  UpdateProductMutation,
  RemoveProductDiscountMutation,
  UploadCatalogImageMutation,
} from '../../../graphql/operations'

type Section = 'products' | 'packages' | 'collections' | 'portfolios' | 'banners'
function dateInput(value?: string | null) {
  if (!value) return ''
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
function dateValue(value: string) { return value ? new Date(value).toISOString() : null }
function slugify(value: string) { return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') }
function readDataUrl(file: File) { return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error('No se pudo leer el archivo.')); reader.readAsDataURL(file) }) }

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="flex min-w-0 flex-col gap-1 text-sm font-medium">{label}{children}</label>
}

function CatalogAdminPage() {
  const { t } = useTranslation()
  const { store, stores, scope, loading: storeLoading } = useCurrentStore()
  const [section, setSection] = useState<Section>('products')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [editId, setEditId] = useState('')
  const [productForm, setProductForm] = useState({ storeId: '', name: '', description: '', categoryId: '', price: '', imageUrl: '', unit: 'UNIDAD', stock: '0' })
  const [packageForm, setPackageForm] = useState({ storeId: '', name: '', description: '', price: '', imageUrl: '', items: [] as { productId: string; quantity: string }[] })
  const [newPackageProduct, setNewPackageProduct] = useState('')
  const [discountForm, setDiscountForm] = useState({ percent: '', label: '', startsAt: '', endsAt: '' })
  const [collectionForm, setCollectionForm] = useState({ name: '', slug: '', description: '', rule: 'CURATED', categoryId: '', productIds: [] as string[], imageUrl: '', imageAlt: '', sortOrder: '0', startsAt: '', endsAt: '' })
  const [portfolioForm, setPortfolioForm] = useState({ name: '', slug: '', description: '', collectionId: '', imageUrl: '', imageAlt: '', sortOrder: '0', startsAt: '', endsAt: '' })
  const [bannerForm, setBannerForm] = useState({ slot: '1', imageUrl: '', imageAlt: '', actionLabel: '', destinationType: 'COLLECTION', destinationId: '', startsAt: '', endsAt: '' })

  const queryStoreId = store?.id ?? null
  const contentStoreId = queryStoreId
  const contentQuery = useQuery(AdminCatalogContentQuery, { variables: { storeId: contentStoreId }, skip: storeLoading })
  const collections = useMemo(() => contentQuery.data?.commercialCollections ?? [], [contentQuery.data?.commercialCollections])
  const portfolios = contentQuery.data?.portfolios ?? []
  const banners = contentQuery.data?.homeBanners ?? []
  const products = contentQuery.data?.products ?? []
  const packages = contentQuery.data?.packages ?? []
  const categories = contentQuery.data?.categories ?? []
  const selectedProduct = products.find(item => item.id === editId)
  const packageStoreId = packageForm.storeId || store?.id || ''
  const packageProducts = products.filter(item => item.isActive && item.store.id === packageStoreId)
  const imageStoreId = store?.id ?? stores[0]?.id ?? ''

  const [uploadImage] = useMutation(UploadCatalogImageMutation)
  const [createProduct] = useMutation(CreateProductMutation)
  const [updateProduct] = useMutation(UpdateProductMutation)
  const [setProductActive] = useMutation(SetProductActiveMutation)
  const [addProductDiscount] = useMutation(AddProductDiscountMutation)
  const [removeProductDiscount] = useMutation(RemoveProductDiscountMutation)
  const [createPackage] = useMutation(CreatePackageMutation)
  const [updatePackage] = useMutation(UpdatePackageMutation)
  const [setPackageActive] = useMutation(SetPackageActiveMutation)
  const [createCollection] = useMutation(CreateCommercialCollectionMutation)
  const [updateCollection] = useMutation(UpdateCommercialCollectionMutation)
  const [setCollectionActive] = useMutation(SetCommercialCollectionActiveMutation)
  const [createPortfolio] = useMutation(CreatePortfolioMutation)
  const [updatePortfolio] = useMutation(UpdatePortfolioMutation)
  const [setPortfolioActive] = useMutation(SetPortfolioActiveMutation)
  const [saveBanner] = useMutation(SaveHomeBannerMutation)
  const [setBannerActive] = useMutation(SetHomeBannerActiveMutation)

  const activeCollections = useMemo(() => collections.filter(item => item.isActive), [collections])
  const refreshing = contentQuery.loading
  const refresh = async () => { await contentQuery.refetch() }
  const resetMessages = () => { setError(''); setNotice('') }
  const reportError = (reason: unknown) => setError(errorMessage(reason))

  async function upload(file?: File, uploadStoreId = imageStoreId) {
    if (!file) return ''
    if (file.size > 5 * 1024 * 1024) throw new Error(t('adminContent.imageTooLarge'))
    if (!uploadStoreId) throw new Error(t('adminContent.selectStoreForImage'))
    const { data } = await uploadImage({ variables: { storeId: uploadStoreId, dataUrl: await readDataUrl(file) } })
    if (!data?.uploadCatalogImage.url) throw new Error(t('adminContent.imageUploadFailed'))
    return data.uploadCatalogImage.url
  }

  function loadProduct(product: typeof products[number]) {
    setEditId(product.id)
    setProductForm({ storeId: product.store.id, name: product.name, description: product.description ?? '', categoryId: product.category.id, price: String(product.price), imageUrl: product.imageUrl ?? '', unit: product.unit, stock: String(product.stock) })
    setDiscountForm({ percent: '', label: '', startsAt: '', endsAt: '' })
  }
  function loadPackage(item: typeof packages[number]) {
    setEditId(item.id)
    setPackageForm({ storeId: item.store.id, name: item.name, description: item.description ?? '', price: String(item.price), imageUrl: item.imageUrl ?? '', items: item.items.map(line => ({ productId: line.productId, quantity: String(line.quantity) })) })
  }
  function loadCollection(item: typeof collections[number]) {
    setEditId(item.id)
    setCollectionForm({ name: item.name, slug: item.slug, description: item.description ?? '', rule: item.rule, categoryId: item.categoryId ?? '', productIds: [...item.productIds], imageUrl: item.imageUrl ?? '', imageAlt: item.imageAlt ?? '', sortOrder: String(item.sortOrder), startsAt: dateInput(item.startsAt), endsAt: dateInput(item.endsAt) })
  }
  function loadPortfolio(item: typeof portfolios[number]) {
    setEditId(item.id)
    setPortfolioForm({ name: item.name, slug: item.slug, description: item.description ?? '', collectionId: item.collectionId, imageUrl: item.imageUrl ?? '', imageAlt: item.imageAlt ?? '', sortOrder: String(item.sortOrder), startsAt: dateInput(item.startsAt), endsAt: dateInput(item.endsAt) })
  }
  function loadBanner(slot: number) {
    const item = banners.find(banner => banner.slot === slot)
    setEditId(item?.id ?? '')
    setBannerForm({ slot: String(slot), imageUrl: item?.imageUrl ?? '', imageAlt: item?.imageAlt ?? '', actionLabel: item?.actionLabel ?? '', destinationType: item?.productId ? 'PRODUCT' : 'COLLECTION', destinationId: item?.productId ?? item?.collectionId ?? '', startsAt: dateInput(item?.startsAt), endsAt: dateInput(item?.endsAt) })
  }

  async function submitProduct(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); resetMessages(); setBusy(true)
    try {
      const file = (event.currentTarget.elements.namedItem('productImage') as HTMLInputElement).files?.[0]
      const imageUrl = file ? await upload(file, productForm.storeId || store?.id || imageStoreId) : productForm.imageUrl || null
      if (editId) {
        await updateProduct({ variables: { id: editId, input: { name: productForm.name, description: productForm.description, categoryId: productForm.categoryId, price: Number(productForm.price), imageUrl, unit: productForm.unit as 'UNIDAD' | 'KG' | 'LITRO' } } })
      } else {
        const storeId = productForm.storeId || store?.id
        if (!storeId) throw new Error(t('adminContent.selectStore'))
        await createProduct({ variables: { input: { storeId, name: productForm.name, description: productForm.description, categoryId: productForm.categoryId, price: Number(productForm.price), imageUrl, unit: productForm.unit as 'UNIDAD' | 'KG' | 'LITRO', stock: Number(productForm.stock), isActive: true } } })
      }
      await refresh(); setNotice(t('adminContent.saved')); setEditId(''); setProductForm({ ...productForm, name: '', description: '', price: '', imageUrl: '', stock: '0' })
    } catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function submitPackage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); resetMessages(); setBusy(true)
    try {
      if (packageForm.items.length < 2) { setError(t('adminContent.packageNeedsTwoProducts')); return }
      if (packageForm.items.some(item => !Number.isInteger(Number(item.quantity)) || Number(item.quantity) < 1)) { setError(t('adminContent.invalidPackageQuantity')); return }
      const file = (event.currentTarget.elements.namedItem('packageImage') as HTMLInputElement).files?.[0]
      const imageUrl = file ? await upload(file, packageForm.storeId || store?.id || imageStoreId) : packageForm.imageUrl || null
      const input = { name: packageForm.name, description: packageForm.description, price: Number(packageForm.price), imageUrl, items: packageForm.items.map(item => ({ productId: item.productId, quantity: Number(item.quantity) })) }
      if (editId) await updatePackage({ variables: { id: editId, input } })
      else {
        const storeId = packageForm.storeId || store?.id
        if (!storeId) throw new Error(t('adminContent.selectStore'))
        await createPackage({ variables: { input: { ...input, storeId, isActive: true } } })
      }
      await refresh(); setNotice(t('adminContent.saved')); setEditId('')
      setPackageForm({ storeId: store?.id ?? '', name: '', description: '', price: '', imageUrl: '', items: [] })
      setNewPackageProduct('')
    } catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function submitDiscount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); resetMessages()
    if (!selectedProduct) return
    if (discountForm.startsAt && discountForm.endsAt && new Date(discountForm.startsAt) >= new Date(discountForm.endsAt)) { setError(t('adminContent.invalidDiscountDates')); return }
    setBusy(true)
    try {
      await addProductDiscount({ variables: { productId: selectedProduct.id, input: { percent: Number(discountForm.percent), label: discountForm.label.trim() || null, startsAt: dateValue(discountForm.startsAt), endsAt: dateValue(discountForm.endsAt) } } })
      await refresh(); setNotice(t('adminContent.discountSaved')); setDiscountForm({ percent: '', label: '', startsAt: '', endsAt: '' })
    } catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function submitCollection(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); resetMessages(); setBusy(true)
    try {
      const file = (event.currentTarget.elements.namedItem('collectionImage') as HTMLInputElement).files?.[0]
      const imageUrl = file ? await upload(file) : collectionForm.imageUrl
      if (!imageUrl) throw new Error(t('adminContent.imageRequired'))
      const input = { ...collectionForm, slug: collectionForm.slug || slugify(collectionForm.name), storeId: queryStoreId, rule: collectionForm.rule as 'CURATED' | 'CATEGORY' | 'ACTIVE_OFFERS' | 'BEST_SELLERS', categoryId: collectionForm.rule === 'CATEGORY' ? collectionForm.categoryId : null, productIds: collectionForm.rule === 'CURATED' ? collectionForm.productIds : [], imageUrl, sortOrder: Number(collectionForm.sortOrder), startsAt: dateValue(collectionForm.startsAt), endsAt: dateValue(collectionForm.endsAt), isActive: true }
      if (editId) await updateCollection({ variables: { id: editId, input } }); else await createCollection({ variables: { input } })
      await refresh(); setNotice(t('adminContent.saved')); setEditId('')
    } catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function submitPortfolio(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); resetMessages(); setBusy(true)
    try {
      const file = (event.currentTarget.elements.namedItem('portfolioImage') as HTMLInputElement).files?.[0]
      const imageUrl = file ? await upload(file) : portfolioForm.imageUrl
      if (!imageUrl) throw new Error(t('adminContent.imageRequired'))
      const input = { ...portfolioForm, slug: portfolioForm.slug || slugify(portfolioForm.name), storeId: queryStoreId, imageUrl, sortOrder: Number(portfolioForm.sortOrder), startsAt: dateValue(portfolioForm.startsAt), endsAt: dateValue(portfolioForm.endsAt), isActive: true }
      if (editId) await updatePortfolio({ variables: { id: editId, input } }); else await createPortfolio({ variables: { input } })
      await refresh(); setNotice(t('adminContent.saved')); setEditId('')
    } catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function submitBanner(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); resetMessages(); setBusy(true)
    try {
      const file = (event.currentTarget.elements.namedItem('bannerImage') as HTMLInputElement).files?.[0]
      const imageUrl = file ? await upload(file) : bannerForm.imageUrl
      if (!imageUrl) throw new Error(t('adminContent.imageRequired'))
      const input = { slot: Number(bannerForm.slot), storeId: queryStoreId, imageUrl, imageAlt: bannerForm.imageAlt, actionLabel: bannerForm.actionLabel, productId: bannerForm.destinationType === 'PRODUCT' ? bannerForm.destinationId : null, collectionId: bannerForm.destinationType === 'COLLECTION' ? bannerForm.destinationId : null, startsAt: dateValue(bannerForm.startsAt), endsAt: dateValue(bannerForm.endsAt), isActive: true }
      await saveBanner({ variables: { input } })
      await refresh(); setNotice(t('adminContent.saved')); setEditId('')
    } catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function retire(kind: Section, id: string) {
    resetMessages(); setBusy(true)
    try {
      if (kind === 'products') await setProductActive({ variables: { id, active: false } })
      if (kind === 'packages') await setPackageActive({ variables: { id, active: false } })
      if (kind === 'collections') await setCollectionActive({ variables: { id, active: false } })
      if (kind === 'portfolios') await setPortfolioActive({ variables: { id, active: false } })
      if (kind === 'banners') await setBannerActive({ variables: { id, active: false } })
      await refresh(); setNotice(t('adminContent.retired'))
    } catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function activateProduct(id: string) {
    resetMessages(); setBusy(true)
    try { await setProductActive({ variables: { id, active: true } }); await refresh(); setNotice(t('adminContent.activated')) }
    catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function activatePackage(id: string) {
    resetMessages(); setBusy(true)
    try { await setPackageActive({ variables: { id, active: true } }); await refresh(); setNotice(t('adminContent.activated')) }
    catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function activate(kind: 'collections' | 'portfolios' | 'banners', id: string) {
    resetMessages(); setBusy(true)
    try {
      if (kind === 'collections') await setCollectionActive({ variables: { id, active: true } })
      if (kind === 'portfolios') await setPortfolioActive({ variables: { id, active: true } })
      if (kind === 'banners') await setBannerActive({ variables: { id, active: true } })
      await refresh(); setNotice(t('adminContent.activated'))
    } catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  async function removeDiscount(discountId: string) {
    if (!selectedProduct) return
    resetMessages(); setBusy(true)
    try { await removeProductDiscount({ variables: { productId: selectedProduct.id, discountId } }); await refresh(); setNotice(t('adminContent.discountRemoved')) }
    catch (reason) { reportError(reason) } finally { setBusy(false) }
  }

  const tabs: { id: Section; label: string }[] = [
    { id: 'products', label: t('adminContent.products') },
    { id: 'packages', label: t('adminContent.packages') },
    { id: 'collections', label: t('adminContent.collections') },
    { id: 'portfolios', label: t('adminContent.portfolios') },
    { id: 'banners', label: t('adminContent.banners') },
  ]

  if (storeLoading) return <p role="status">{t('adminContent.loading')}</p>
  if (scope.kind === 'none') return <section className="state-box"><h1>{t('adminContent.noStoreTitle')}</h1><p>{t('adminContent.noStore')}</p></section>

  return <div className="flex min-w-0 flex-col gap-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold">{t('adminContent.title')}</h1><p className="mt-1 text-sm text-(--pickaroo-muted)">{store?.name ?? t('stores.all')}</p></div><button className="btn-secondary" type="button" disabled={refreshing} onClick={() => void refresh()}>{refreshing ? t('adminContent.loading') : t('inventory.refresh')}</button></header>
    <nav className="flex flex-wrap gap-2 border-b border-(--pickaroo-border)" aria-label={t('adminContent.sections')}>{tabs.map(tab => <button key={tab.id} type="button" className={`px-3 py-2 text-sm font-medium ${section === tab.id ? 'border-b-2 border-(--pickaroo-orange) text-(--pickaroo-onyx)' : 'text-(--pickaroo-muted)'}`} aria-current={section === tab.id ? 'page' : undefined} onClick={() => { setSection(tab.id); setEditId(''); resetMessages() }}>{tab.label}</button>)}</nav>
    {error && <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}

    {section === 'products' && <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,.7fr)]"><div><h2 className="mb-3 text-lg font-semibold">{t('adminContent.productList')}</h2>{contentQuery.error ? <p role="alert">{t('adminContent.loadFailed')} <button type="button" onClick={() => void contentQuery.refetch()}>{t('catalog.retry')}</button></p> : products.length === 0 ? <div className="state-box"><p>{t('adminContent.noProducts')}</p></div> : <div className="overflow-x-auto rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel)"><table className="w-full min-w-155 text-left text-sm"><thead><tr className="border-b border-(--pickaroo-border)"><th className="p-3">{t('adminContent.product')}</th><th className="p-3">{t('adminContent.store')}</th><th className="p-3">{t('adminContent.price')}</th><th className="p-3">{t('adminContent.status')}</th><th className="p-3">{t('adminContent.actions')}</th></tr></thead><tbody>{products.map(item => <tr className="border-b border-(--pickaroo-border) last:border-0" key={item.id}><td className="p-3"><div className="flex items-center gap-3">{item.imageUrl ? <img className="h-12 w-12 rounded-lg object-cover" src={item.imageUrl} alt="" loading="lazy" /> : <span className="h-12 w-12 rounded-lg bg-(--pickaroo-page)" />}<span><strong>{item.name}</strong><small className="block text-(--pickaroo-muted)">{item.category.name}</small></span></div></td><td className="p-3">{item.store.name}</td><td className="p-3">${item.price.toFixed(2)}</td><td className="p-3">{item.isActive ? t('adminContent.active') : t('adminContent.inactive')}</td><td className="p-3"><div className="flex gap-3"><button className="font-medium underline" type="button" onClick={() => loadProduct(item)}>{t('adminContent.edit')}</button>{item.isActive ? <button className="font-medium text-red-700 underline" type="button" disabled={busy} onClick={() => void retire('products', item.id)}>{t('adminContent.retire')}</button> : <button className="font-medium underline" type="button" disabled={busy} onClick={() => void activateProduct(item.id)}>{t('adminContent.activate')}</button>}</div></td></tr>)}</tbody></table></div>}</div>
      <div className="flex min-w-0 flex-col gap-4">
      <form className="flex flex-col gap-3 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4" onSubmit={event => void submitProduct(event)}><h2 className="text-lg font-semibold">{editId ? t('adminContent.editProduct') : t('adminContent.newProduct')}</h2>{!store && <Field label={t('adminContent.store')}><select required className="form-control" value={productForm.storeId} onChange={event => setProductForm({ ...productForm, storeId: event.target.value })}><option value="">{t('adminContent.chooseStore')}</option>{stores.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>}<Field label={t('adminContent.name')}><input className="form-control" required maxLength={200} value={productForm.name} onChange={event => setProductForm({ ...productForm, name: event.target.value })} /></Field><Field label={t('adminContent.description')}><textarea className="form-control" maxLength={4000} rows={3} value={productForm.description} onChange={event => setProductForm({ ...productForm, description: event.target.value })} /></Field><Field label={t('adminContent.category')}><select className="form-control" required value={productForm.categoryId} onChange={event => setProductForm({ ...productForm, categoryId: event.target.value })}><option value="">{t('adminContent.chooseCategory')}</option>{categories.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field><div className="grid grid-cols-2 gap-3"><Field label={t('adminContent.price')}><input className="form-control" required type="number" min="0.01" step="0.01" value={productForm.price} onChange={event => setProductForm({ ...productForm, price: event.target.value })} /></Field><Field label={t('adminContent.unit')}><select className="form-control" value={productForm.unit} onChange={event => setProductForm({ ...productForm, unit: event.target.value })}>{['UNIDAD', 'KG', 'LITRO'].map(unit => <option key={unit}>{unit}</option>)}</select></Field></div>{!editId && <Field label={t('adminContent.stock')}><input className="form-control" type="number" min="0" step="1" value={productForm.stock} onChange={event => setProductForm({ ...productForm, stock: event.target.value })} /></Field>}<Field label={t('adminContent.image')}><input name="productImage" className="form-control" type="file" accept="image/jpeg,image/png,image/webp,image/gif" /><small className="text-(--pickaroo-muted)">{t('adminContent.imageHelp')}</small></Field>{productForm.imageUrl && <img className="h-32 w-full rounded-lg object-contain" src={productForm.imageUrl} alt={t('adminContent.currentImage')} />}<div className="flex gap-2"><button className="btn-brand" disabled={busy || categories.length === 0}>{busy ? t('adminContent.saving') : t('adminContent.save')}</button>{editId && <button className="btn-secondary" type="button" onClick={() => { setEditId(''); setProductForm({ ...productForm, name: '', description: '', price: '', imageUrl: '', stock: '0' }) }}>{t('adminContent.cancel')}</button>}</div></form>
      {selectedProduct && <section className="rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4"><h2 className="text-lg font-semibold">{t('adminContent.discountsFor', { name: selectedProduct.name })}</h2>{selectedProduct.discounts.length === 0 ? <p className="my-2 text-sm text-(--pickaroo-muted)">{t('adminContent.noDiscounts')}</p> : <ul className="my-3 divide-y divide-(--pickaroo-border)">{selectedProduct.discounts.map(discount => <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm" key={discount.id}><span><strong>{discount.percent}%</strong>{discount.label ? ` · ${discount.label}` : ''}<small className="block text-(--pickaroo-muted)">{discount.isCurrent ? t('adminContent.discountCurrent') : t('adminContent.discountScheduledOrExpired')}</small></span><button className="font-medium text-red-700 underline" type="button" disabled={busy} onClick={() => void removeDiscount(discount.id)}>{t('adminContent.removeDiscount')}</button></li>)}</ul>}<form className="mt-3 flex flex-col gap-3 border-t border-(--pickaroo-border) pt-3" onSubmit={event => void submitDiscount(event)}><h3 className="font-semibold">{t('adminContent.addDiscount')}</h3><div className="grid grid-cols-2 gap-3"><Field label={t('adminContent.discountPercent')}><input required className="form-control" type="number" min="0.01" max="100" step="0.01" value={discountForm.percent} onChange={event => setDiscountForm({ ...discountForm, percent: event.target.value })} /></Field><Field label={t('adminContent.discountLabel')}><input className="form-control" maxLength={100} value={discountForm.label} onChange={event => setDiscountForm({ ...discountForm, label: event.target.value })} /></Field></div><div className="grid grid-cols-2 gap-3"><Field label={t('adminContent.startsAt')}><input className="form-control" type="datetime-local" value={discountForm.startsAt} onChange={event => setDiscountForm({ ...discountForm, startsAt: event.target.value })} /></Field><Field label={t('adminContent.endsAt')}><input className="form-control" type="datetime-local" value={discountForm.endsAt} onChange={event => setDiscountForm({ ...discountForm, endsAt: event.target.value })} /></Field></div><button className="btn-brand" disabled={busy}>{busy ? t('adminContent.saving') : t('adminContent.addDiscount')}</button></form></section>}
      </div>
    </section>}

    {section === 'packages' && <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(300px,.7fr)]"><div><h2 className="mb-3 text-lg font-semibold">{t('adminContent.packageList')}</h2>{contentQuery.error ? <p role="alert">{t('adminContent.loadFailed')} <button type="button" onClick={() => void contentQuery.refetch()}>{t('catalog.retry')}</button></p> : packages.length === 0 ? <div className="state-box"><p>{t('adminContent.noPackages')}</p></div> : <ul className="divide-y divide-(--pickaroo-border) rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel)">{packages.map(item => <li className="flex flex-wrap items-center gap-3 p-3" key={item.id}>{item.imageUrl ? <img className="h-14 w-14 rounded-lg object-cover" src={item.imageUrl} alt="" loading="lazy" /> : <span className="h-14 w-14 rounded-lg bg-(--pickaroo-page)" />}<div className="min-w-0 flex-1"><strong>{item.name}</strong><small className="block text-(--pickaroo-muted)">{item.items.length} · {t('adminContent.packageProducts')} · ${item.price.toFixed(2)} · {t('adminContent.availablePackages', { count: item.availableStock })}</small><small className="block text-(--pickaroo-muted)">{item.store.name} · {item.isActive ? t('adminContent.active') : t('adminContent.inactive')}</small></div><button className="font-medium underline" type="button" onClick={() => loadPackage(item)}>{t('adminContent.edit')}</button>{item.isActive ? <button className="font-medium text-red-700 underline" type="button" disabled={busy} onClick={() => void retire('packages', item.id)}>{t('adminContent.retire')}</button> : <button className="font-medium underline" type="button" disabled={busy} onClick={() => void activatePackage(item.id)}>{t('adminContent.activate')}</button>}</li>)}</ul>}</div>
      <form className="flex min-w-0 flex-col gap-3 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4" onSubmit={event => void submitPackage(event)}><h2 className="text-lg font-semibold">{editId && packages.some(item => item.id === editId) ? t('adminContent.editPackage') : t('adminContent.newPackage')}</h2>{!store && <Field label={t('adminContent.store')}><select required className="form-control" value={packageForm.storeId} disabled={Boolean(editId)} onChange={event => { setPackageForm({ ...packageForm, storeId: event.target.value, items: [] }); setNewPackageProduct('') }}><option value="">{t('adminContent.chooseStore')}</option>{stores.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>}<Field label={t('adminContent.name')}><input required maxLength={200} className="form-control" value={packageForm.name} onChange={event => setPackageForm({ ...packageForm, name: event.target.value })} /></Field><Field label={t('adminContent.description')}><textarea rows={2} maxLength={4000} className="form-control" value={packageForm.description} onChange={event => setPackageForm({ ...packageForm, description: event.target.value })} /></Field><Field label={t('adminContent.price')}><input required type="number" min="0.01" step="0.01" className="form-control" value={packageForm.price} onChange={event => setPackageForm({ ...packageForm, price: event.target.value })} /></Field><Field label={t('adminContent.image')}><input name="packageImage" className="form-control" type="file" accept="image/jpeg,image/png,image/webp,image/gif" /><small className="text-(--pickaroo-muted)">{t('adminContent.imageHelp')}</small></Field>{packageForm.imageUrl && <img className="h-28 w-full rounded-lg object-contain" src={packageForm.imageUrl} alt={t('adminContent.currentImage')} />}<div className="flex flex-col gap-2"><Field label={t('adminContent.packageProducts')}><select className="form-control" value={newPackageProduct} onChange={event => setNewPackageProduct(event.target.value)}><option value="">{t('adminContent.chooseProduct')}</option>{packageProducts.filter(item => !packageForm.items.some(line => line.productId === item.id)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><button className="btn-secondary self-start" type="button" disabled={!newPackageProduct || busy} onClick={() => { setPackageForm({ ...packageForm, items: [...packageForm.items, { productId: newPackageProduct, quantity: '1' }] }); setNewPackageProduct('') }}>{t('adminContent.addPackageProduct')}</button>{packageForm.items.length === 0 ? <p className="text-sm text-(--pickaroo-muted)">{t('adminContent.packageNeedsTwoProducts')}</p> : <ul className="divide-y divide-(--pickaroo-border)">{packageForm.items.map(line => { const item = products.find(product => product.id === line.productId); return <li key={line.productId} className="flex items-center gap-2 py-2"><span className="min-w-0 flex-1 text-sm">{item?.name ?? line.productId}</span><Field label={t('adminContent.quantity')}><input aria-label={t('adminContent.quantityFor', { name: item?.name ?? '' })} className="form-control w-20" type="number" min="1" step="1" value={line.quantity} onChange={event => setPackageForm({ ...packageForm, items: packageForm.items.map(candidate => candidate.productId === line.productId ? { ...candidate, quantity: event.target.value } : candidate) })} /></Field><button className="text-red-700 underline" type="button" onClick={() => setPackageForm({ ...packageForm, items: packageForm.items.filter(candidate => candidate.productId !== line.productId) })}>{t('adminContent.removePackageProduct')}</button></li> })}</ul>}</div><div className="flex gap-2"><button className="btn-brand" disabled={busy || packageForm.items.length < 2 || packageProducts.length === 0}>{busy ? t('adminContent.saving') : t('adminContent.save')}</button>{editId && packages.some(item => item.id === editId) && <button className="btn-secondary" type="button" onClick={() => { setEditId(''); setPackageForm({ storeId: store?.id ?? '', name: '', description: '', price: '', imageUrl: '', items: [] }) }}>{t('adminContent.cancel')}</button>}</div></form>
    </section>}

    {section === 'collections' && <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)]"><div><h2 className="mb-3 text-lg font-semibold">{t('adminContent.collections')}</h2>{collections.length === 0 ? <div className="state-box">{t('adminContent.noCollections')}</div> : <ul className="divide-y divide-(--pickaroo-border) rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel)">{collections.map(item => <li className="flex flex-wrap items-center justify-between gap-3 p-3" key={item.id}>{item.imageUrl && <img className="h-14 w-20 rounded-lg object-cover" src={item.imageUrl} alt="" loading="lazy" />}<div className="min-w-0 flex-1"><strong>{item.name}</strong><small className="block text-(--pickaroo-muted)">{item.rule} · {item.isActive ? t('adminContent.active') : t('adminContent.inactive')}</small></div><button className="underline" type="button" onClick={() => loadCollection(item)}>{t('adminContent.edit')}</button>{item.isActive ? <button className="text-red-700 underline" type="button" disabled={busy} onClick={() => void retire('collections', item.id)}>{t('adminContent.retire')}</button> : <button className="underline" type="button" disabled={busy} onClick={() => void activate('collections', item.id)}>{t('adminContent.activate')}</button>}</li>)}</ul>}</div>
      <form className="flex flex-col gap-3 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4" onSubmit={event => void submitCollection(event)}><h2 className="text-lg font-semibold">{editId ? t('adminContent.editCollection') : t('adminContent.newCollection')}</h2><Field label={t('adminContent.name')}><input required className="form-control" value={collectionForm.name} onChange={event => setCollectionForm({ ...collectionForm, name: event.target.value, slug: collectionForm.slug || slugify(event.target.value) })} /></Field><Field label={t('adminContent.slug')}><input required className="form-control" value={collectionForm.slug} onChange={event => setCollectionForm({ ...collectionForm, slug: slugify(event.target.value) })} /></Field><Field label={t('adminContent.description')}><textarea rows={2} className="form-control" value={collectionForm.description} onChange={event => setCollectionForm({ ...collectionForm, description: event.target.value })} /></Field><Field label={t('adminContent.rule')}><select className="form-control" value={collectionForm.rule} onChange={event => setCollectionForm({ ...collectionForm, rule: event.target.value })}>{[['CURATED', t('adminContent.curated')], ['CATEGORY', t('adminContent.byCategory')], ['ACTIVE_OFFERS', t('adminContent.offers')], ['BEST_SELLERS', t('adminContent.bestSellers')]].map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></Field>{collectionForm.rule === 'CATEGORY' && <Field label={t('adminContent.category')}><select required className="form-control" value={collectionForm.categoryId} onChange={event => setCollectionForm({ ...collectionForm, categoryId: event.target.value })}><option value="">{t('adminContent.chooseCategory')}</option>{categories.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>}{collectionForm.rule === 'CURATED' && <Field label={t('adminContent.products')}><select multiple required className="form-control min-h-28" value={collectionForm.productIds} onChange={event => setCollectionForm({ ...collectionForm, productIds: [...event.target.selectedOptions].map(option => option.value) })}>{products.filter(item => item.isActive && (!store || item.store.id === store.id)).map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></Field>}<Field label={t('adminContent.image')}><input name="collectionImage" required={!collectionForm.imageUrl} className="form-control" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />{collectionForm.imageUrl && <img className="mt-2 h-24 w-full rounded-lg object-cover" src={collectionForm.imageUrl} alt="" />}</Field><Field label={t('adminContent.imageAlt')}><input required className="form-control" value={collectionForm.imageAlt} onChange={event => setCollectionForm({ ...collectionForm, imageAlt: event.target.value })} /></Field><div className="grid grid-cols-2 gap-3"><Field label={t('adminContent.startsAt')}><input className="form-control" type="datetime-local" value={collectionForm.startsAt} onChange={event => setCollectionForm({ ...collectionForm, startsAt: event.target.value })} /></Field><Field label={t('adminContent.endsAt')}><input className="form-control" type="datetime-local" value={collectionForm.endsAt} onChange={event => setCollectionForm({ ...collectionForm, endsAt: event.target.value })} /></Field></div><Field label={t('adminContent.sortOrder')}><input className="form-control" type="number" min="0" step="1" value={collectionForm.sortOrder} onChange={event => setCollectionForm({ ...collectionForm, sortOrder: event.target.value })} /></Field><button className="btn-brand" disabled={busy}>{busy ? t('adminContent.saving') : t('adminContent.save')}</button></form></section>}

    {section === 'portfolios' && <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)]"><div><h2 className="mb-3 text-lg font-semibold">{t('adminContent.portfolios')}</h2>{portfolios.length === 0 ? <div className="state-box">{t('adminContent.noPortfolios')}</div> : <ul className="divide-y divide-(--pickaroo-border) rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel)">{portfolios.map(item => <li className="flex items-center gap-3 p-3" key={item.id}>{item.imageUrl && <img className="h-14 w-20 rounded-lg object-cover" src={item.imageUrl} alt="" loading="lazy" />}<div className="min-w-0 flex-1"><strong>{item.name}</strong><small className="block text-(--pickaroo-muted)">{item.slug}</small></div><button className="underline" type="button" onClick={() => loadPortfolio(item)}>{t('adminContent.edit')}</button>{item.isActive ? <button className="text-red-700 underline" type="button" disabled={busy} onClick={() => void retire('portfolios', item.id)}>{t('adminContent.retire')}</button> : <button className="underline" type="button" disabled={busy} onClick={() => void activate('portfolios', item.id)}>{t('adminContent.activate')}</button>}</li>)}</ul>}</div>
      <form className="flex flex-col gap-3 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4" onSubmit={event => void submitPortfolio(event)}><h2 className="text-lg font-semibold">{editId ? t('adminContent.editPortfolio') : t('adminContent.newPortfolio')}</h2><Field label={t('adminContent.name')}><input required className="form-control" value={portfolioForm.name} onChange={event => setPortfolioForm({ ...portfolioForm, name: event.target.value, slug: portfolioForm.slug || slugify(event.target.value) })} /></Field><Field label={t('adminContent.slug')}><input required className="form-control" value={portfolioForm.slug} onChange={event => setPortfolioForm({ ...portfolioForm, slug: slugify(event.target.value) })} /></Field><Field label={t('adminContent.description')}><textarea className="form-control" value={portfolioForm.description} onChange={event => setPortfolioForm({ ...portfolioForm, description: event.target.value })} /></Field><Field label={t('adminContent.collection')}><select required className="form-control" value={portfolioForm.collectionId} onChange={event => setPortfolioForm({ ...portfolioForm, collectionId: event.target.value })}><option value="">{t('adminContent.chooseCollection')}</option>{activeCollections.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><Field label={t('adminContent.image')}><input name="portfolioImage" required={!portfolioForm.imageUrl} className="form-control" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />{portfolioForm.imageUrl && <img className="mt-2 h-24 w-full rounded-lg object-cover" src={portfolioForm.imageUrl} alt="" />}</Field><Field label={t('adminContent.imageAlt')}><input required className="form-control" value={portfolioForm.imageAlt} onChange={event => setPortfolioForm({ ...portfolioForm, imageAlt: event.target.value })} /></Field><div className="grid grid-cols-2 gap-3"><Field label={t('adminContent.startsAt')}><input className="form-control" type="datetime-local" value={portfolioForm.startsAt} onChange={event => setPortfolioForm({ ...portfolioForm, startsAt: event.target.value })} /></Field><Field label={t('adminContent.endsAt')}><input className="form-control" type="datetime-local" value={portfolioForm.endsAt} onChange={event => setPortfolioForm({ ...portfolioForm, endsAt: event.target.value })} /></Field></div><Field label={t('adminContent.sortOrder')}><input className="form-control" type="number" min="0" value={portfolioForm.sortOrder} onChange={event => setPortfolioForm({ ...portfolioForm, sortOrder: event.target.value })} /></Field><button className="btn-brand" disabled={busy || activeCollections.length === 0}>{busy ? t('adminContent.saving') : t('adminContent.save')}</button></form></section>}

    {section === 'banners' && <section className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.2fr)_minmax(300px,.8fr)]"><div><h2 className="mb-3 text-lg font-semibold">{t('adminContent.banners')}</h2><p className="mb-3 text-sm text-(--pickaroo-muted)">{t('adminContent.bannerHelp')}</p><div className="grid gap-3 sm:grid-cols-2">{[1, 2, 3, 4, 5].map(slot => { const item = banners.find(banner => banner.slot === slot); return <article key={slot} className="overflow-hidden rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel)">{item?.imageUrl ? <img className="aspect-[3.3/1] w-full object-cover" src={item.imageUrl} alt={item.imageAlt} loading="lazy" /> : <div className="grid aspect-[3.3/1] place-items-center bg-(--pickaroo-page) text-sm text-(--pickaroo-muted)">{t('adminContent.emptySlot')}</div>}<div className="flex items-center justify-between gap-3 p-3"><div><strong>{t('adminContent.bannerSlot', { slot })}</strong><small className="block">{item?.actionLabel || t('adminContent.emptySlot')}</small></div><button className="underline" type="button" onClick={() => loadBanner(slot)}>{t(item ? 'adminContent.edit' : 'adminContent.add')}</button>{item?.isActive ? <button className="text-red-700 underline" type="button" disabled={busy} onClick={() => void retire('banners', item.id)}>{t('adminContent.retire')}</button> : item && <button className="underline" type="button" disabled={busy} onClick={() => void activate('banners', item.id)}>{t('adminContent.activate')}</button>}</div></article> })}</div></div>
      <form className="flex flex-col gap-3 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-4" onSubmit={event => void submitBanner(event)}><h2 className="text-lg font-semibold">{t(editId ? 'adminContent.editBanner' : 'adminContent.newBanner')}</h2><Field label={t('adminContent.bannerSlotLabel')}><select className="form-control" value={bannerForm.slot} onChange={event => { setBannerForm({ ...bannerForm, slot: event.target.value }); loadBanner(Number(event.target.value)) }}>{[1, 2, 3, 4, 5].map(slot => <option value={slot} key={slot}>{t('adminContent.bannerSlot', { slot })}</option>)}</select></Field><Field label={t('adminContent.image')}><input name="bannerImage" className="form-control" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />{bannerForm.imageUrl && <img className="mt-2 aspect-[3.3/1] w-full rounded-lg object-cover" src={bannerForm.imageUrl} alt="" />}</Field><Field label={t('adminContent.imageAlt')}><input required className="form-control" value={bannerForm.imageAlt} onChange={event => setBannerForm({ ...bannerForm, imageAlt: event.target.value })} /></Field><Field label={t('adminContent.actionLabel')}><input required maxLength={80} className="form-control" value={bannerForm.actionLabel} onChange={event => setBannerForm({ ...bannerForm, actionLabel: event.target.value })} /></Field><Field label={t('adminContent.destinationType')}><select className="form-control" value={bannerForm.destinationType} onChange={event => setBannerForm({ ...bannerForm, destinationType: event.target.value, destinationId: '' })}><option value="COLLECTION">{t('adminContent.collection')}</option><option value="PRODUCT">{t('adminContent.product')}</option></select></Field><Field label={t('adminContent.destination')}><select required className="form-control" value={bannerForm.destinationId} onChange={event => setBannerForm({ ...bannerForm, destinationId: event.target.value })}><option value="">{t('adminContent.chooseDestination')}</option>{bannerForm.destinationType === 'COLLECTION' ? activeCollections.map(item => <option key={item.id} value={item.id}>{item.name}</option>) : products.filter(item => item.isActive && (!store || item.store.id === store.id)).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></Field><div className="grid grid-cols-2 gap-3"><Field label={t('adminContent.startsAt')}><input className="form-control" type="datetime-local" value={bannerForm.startsAt} onChange={event => setBannerForm({ ...bannerForm, startsAt: event.target.value })} /></Field><Field label={t('adminContent.endsAt')}><input className="form-control" type="datetime-local" value={bannerForm.endsAt} onChange={event => setBannerForm({ ...bannerForm, endsAt: event.target.value })} /></Field></div><button className="btn-brand" disabled={busy}>{busy ? t('adminContent.saving') : t('adminContent.save')}</button></form></section>}
  </div>
}

export default CatalogAdminPage
