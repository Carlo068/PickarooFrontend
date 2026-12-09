import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AuthUser } from '../auth/AuthContext'
import { StoreIcon } from '../components/StoreIcon'
import type { ShopperListsQuery as ShopperListsData, StorefrontProductsQuery } from '../gql/graphql'
import { AddListProduct, CreateShopperList, DeleteShopperList, RemoveListProduct, ShopperListsQuery } from '../graphql/operations'

type ShopperList = ShopperListsData['shoppingLists'][number]

export function ShopperLists({
  user,
  products,
  cartStoreId,
  cartStoreName,
  cartBusy,
  onAddShoppingList,
}: {
  user: AuthUser
  products: StorefrontProductsQuery['products']
  cartStoreId?: string
  cartStoreName?: string
  cartBusy: boolean
  onAddShoppingList: (listId: string, storeId: string) => Promise<boolean>
}) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [storePicker, setStorePicker] = useState<ShopperList>()
  const [cartFeedback, setCartFeedback] = useState<'added' | 'failed' | 'blocked'>()
  const lists = useQuery(ShopperListsQuery, { variables: { userId: user.id }, fetchPolicy: 'network-only' })
  const [create, creating] = useMutation(CreateShopperList, { refetchQueries: [ShopperListsQuery] })
  const [add] = useMutation(AddListProduct, { refetchQueries: [ShopperListsQuery] })
  const [remove] = useMutation(RemoveListProduct, { refetchQueries: [ShopperListsQuery] })
  const [removeList] = useMutation(DeleteShopperList, { refetchQueries: [ShopperListsQuery] })
  const storesFor = (list: ShopperList) => {
    const stores = new Map<string, { id: string; name: string }>()
    for (const item of list.items) {
      const catalogItem = item.product ?? item.package
      if (catalogItem?.store.isActive) stores.set(catalogItem.store.id, { id: catalogItem.store.id, name: catalogItem.store.name })
    }
    return [...stores.values()]
  }
  const addFromStore = async (list: ShopperList, storeId: string) => {
    setCartFeedback(undefined)
    setStorePicker(undefined)
    setCartFeedback(await onAddShoppingList(list.id, storeId) ? 'added' : 'failed')
  }
  const addList = (list: ShopperList) => {
    const stores = storesFor(list)
    const allowed = cartStoreId ? stores.filter(store => store.id === cartStoreId) : stores
    if (!allowed.length) {
      setCartFeedback('blocked')
      return
    }
    if (allowed.length === 1) void addFromStore(list, allowed[0].id)
    else setStorePicker(list)
  }
  return <section id="listas" className="page-container scroll-mt-40 py-10 md:py-14" aria-labelledby="lists-heading">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <h2 id="lists-heading" className="text-title-card font-bold md:text-display-section">{t('lists.title')}</h2>
      <form onSubmit={event => {
        event.preventDefault()
        const trimmed = name.trim()
        if (trimmed) void create({ variables: { input: { userId: user.id, name: trimmed } } }).then(() => setName('')).catch(() => undefined)
      }} className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium sm:w-64 sm:flex-none">{t('lists.name')} <input className="form-control" value={name} maxLength={80} onChange={event => setName(event.target.value)} /></label>
        <button className="btn-primary" disabled={creating.loading || !name.trim()}>{t('lists.create')}</button>
      </form>
    </div>
    {lists.loading && <p role="status" className="state-note">{t('catalog.loading')}</p>}
    {(lists.error || creating.error) && <div role="alert" className="notice notice-negative mb-4 flex flex-wrap items-center justify-between gap-3">{t('lists.error')} <button onClick={() => void lists.refetch().catch(() => undefined)}>{t('catalog.retry')}</button></div>}
    {lists.data?.shoppingLists.length === 0 && <p className="rounded-2xl bg-canvas-softer px-6 py-8 text-center text-body">{t('lists.empty')}</p>}
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{lists.data?.shoppingLists.map(list => <li className="flex flex-col gap-3 rounded-2xl border border-canvas-soft bg-canvas p-4 md:p-6" key={list.id}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-title-small font-bold">{list.name}</h3>
        <button className="shrink-0 text-sm font-medium underline underline-offset-4" onClick={() => void removeList({ variables: { id: list.id } }).catch(() => undefined)}>{t('lists.delete')}</button>
      </div>
      {list.items.length === 0 ? <p className="text-sm text-body">{t('lists.emptyItems')}</p> : <ul className="divide-y divide-canvas-soft">{list.items.map(item => {
        const product = item.product
        const packageItem = item.package
        const catalogItem = product ?? packageItem
        return <li key={catalogItem?.id} className="flex items-center justify-between gap-3 py-2">
          <span className="min-w-0">{catalogItem?.name} × {item.quantity}{catalogItem && <small className="ml-2 text-body">· {catalogItem.store.name}</small>}</span>
          {product && <button className="shrink-0 text-sm font-medium underline underline-offset-4" onClick={() => void remove({ variables: { listId: list.id, productId: product.id } }).catch(() => undefined)}>{t('lists.remove')}</button>}
        </li>
      })}</ul>}
      <div className="flex flex-wrap gap-2">{(lists.data?.shoppingLists ?? []).length > 0 && <select className="form-control" aria-label={t('lists.addProduct', { list: list.name })} onChange={event => {
        const productId = event.target.value
        if (productId) void add({ variables: { listId: list.id, productId, quantity: 1 } }).catch(() => undefined)
        event.target.value = ''
      }}><option value="">{t('lists.addProduct', { list: list.name })}</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select>}</div>
      {!!list.items.length && <div className="mt-auto flex flex-col gap-2">
        {cartStoreId && !storesFor(list).some(store => store.id === cartStoreId) && <p role="status" className="text-sm">{t('lists.cartStoreBlocked', { store: cartStoreName ?? '' })}</p>}
        {cartStoreId && storesFor(list).some(store => store.id !== cartStoreId) && <p className="text-sm text-body">{t('lists.addSelectedStoreOnly')}</p>}
        <button type="button" className="btn-secondary" disabled={cartBusy} onClick={() => addList(list)}>{t('lists.addAll')}</button>
      </div>}
    </li>)}</ul>
    {cartFeedback === 'added' && <p role="status" className="notice notice-positive mt-4">{t('lists.added')}</p>}
    {cartFeedback === 'failed' && <p role="alert" className="notice notice-negative mt-4">{t('lists.cartError')}</p>}
    {cartFeedback === 'blocked' && <p role="alert" className="notice notice-negative mt-4">{t('lists.cartStoreBlocked', { store: cartStoreName ?? '' })}</p>}
    {storePicker && <div role="dialog" aria-modal="true" aria-labelledby="list-store-heading" className="fixed inset-0 z-[1100] grid place-items-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-2xl bg-canvas p-6 shadow-l2">
        <h3 id="list-store-heading" className="text-title-small font-bold">{t('lists.chooseStore')}</h3>
        <p className="mt-2 text-body">{t('lists.addSelectedStoreOnly')}</p>
        <ul className="my-4 grid gap-2">{storesFor(storePicker).map(store => <li key={store.id}>
          <button type="button" disabled={cartBusy} className="flex min-h-14 w-full items-center justify-between rounded-2xl border border-pressed p-4 text-left font-medium hover:bg-canvas-soft" onClick={() => void addFromStore(storePicker, store.id)}>{store.name}<StoreIcon name="chevron-right" size={18} /></button>
        </li>)}</ul>
        <button type="button" className="btn-secondary w-full" onClick={() => setStorePicker(undefined)}>{t('common.cancel')}</button>
      </div>
    </div>}
  </section>
}
