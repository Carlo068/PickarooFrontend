import { useMutation, useQuery } from '@apollo/client/react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AuthUser } from '../auth/AuthContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Dialog } from '../components/Dialog'
import { EmptyState } from '../components/EmptyState'
import { ErrorNotice } from '../components/ErrorNotice'
import { Skeleton, SkeletonBlock, SkeletonCard } from '../components/Skeleton'
import { StoreIcon } from '../components/StoreIcon'
import { FieldError } from '../forms/FieldError'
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
  const [nameMissing, setNameMissing] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)
  const closePicker = useRef<HTMLButtonElement>(null)
  const [deleting, setDeleting] = useState<ShopperList>()
  const [storePicker, setStorePicker] = useState<ShopperList>()
  const [cartFeedback, setCartFeedback] = useState<'added' | 'failed' | 'blocked'>()
  const lists = useQuery(ShopperListsQuery, { variables: { userId: user.id }, fetchPolicy: 'network-only' })
  const [create, creating] = useMutation(CreateShopperList, { refetchQueries: [ShopperListsQuery] })
  const [add] = useMutation(AddListProduct, { refetchQueries: [ShopperListsQuery] })
  const [remove] = useMutation(RemoveListProduct, { refetchQueries: [ShopperListsQuery] })
  // The dialog stays until the list is gone, so the focus never goes back to a button about to disappear.
  const [removeList, removing] = useMutation(DeleteShopperList, { refetchQueries: [ShopperListsQuery], awaitRefetchQueries: true })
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
      <form noValidate onSubmit={event => {
        event.preventDefault()
        const trimmed = name.trim()
        setNameMissing(!trimmed)
        if (!trimmed) return nameInput.current?.focus()
        void create({ variables: { input: { userId: user.id, name: trimmed } } }).then(() => setName('')).catch(() => undefined)
      }} className="flex w-full flex-wrap items-end gap-x-2 gap-y-1 sm:w-auto">
        <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm font-medium sm:w-64 sm:flex-none">{t('lists.name')} <input ref={nameInput} className="form-control" value={name} maxLength={80} aria-invalid={nameMissing || undefined} aria-describedby={nameMissing ? 'list-name-error' : undefined} onChange={event => { setName(event.target.value); setNameMissing(false) }} /></label>
        <button className="btn-primary" disabled={creating.loading}>{t('lists.create')}</button>
        {nameMissing && <div className="basis-full"><FieldError id="list-name-error">{t('lists.nameRequired')}</FieldError></div>}
      </form>
    </div>
    {lists.loading && !lists.data && <Skeleton label={t('lists.loading')}><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map(card => <SkeletonCard key={card}><SkeletonBlock className="h-7 w-1/2" /><SkeletonBlock className="h-5" /><SkeletonBlock className="h-11" /></SkeletonCard>)}</div></Skeleton>}
    {(lists.error || creating.error) && <ErrorNotice className="mb-4" error={lists.error ?? creating.error} operation={lists.error ? 'ShopperLists' : 'CreateShopperList'} fallback={t('lists.error')} onRetry={() => void lists.refetch().catch(() => undefined)} />}
    {lists.data?.shoppingLists.length === 0 && <EmptyState title={t('lists.empty')} text={t('lists.emptyText')} />}
    <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{lists.data?.shoppingLists.map(list => <li className="flex flex-col gap-3 rounded-2xl border border-canvas-soft bg-canvas p-4 md:p-6" key={list.id}>
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-title-small font-bold">{list.name}</h3>
        <button type="button" className="btn-text" onClick={() => { removing.reset(); setDeleting(list) }}>{t('lists.delete')}</button>
      </div>
      {list.items.length === 0 ? <p className="text-sm text-body">{t('lists.emptyItems')}</p> : <ul className="divide-y divide-canvas-soft">{list.items.map(item => {
        const product = item.product
        const packageItem = item.package
        const catalogItem = product ?? packageItem
        return <li key={catalogItem?.id} className="flex items-center justify-between gap-3 py-1">
          <span className="min-w-0">{catalogItem?.name} × {item.quantity}{catalogItem && <small className="ml-2 text-sm text-body">· {catalogItem.store.name}</small>}</span>
          {product && <button type="button" className="btn-text" onClick={() => void remove({ variables: { listId: list.id, productId: product.id } }).catch(() => undefined)}>{t('lists.remove')}</button>}
        </li>
      })}</ul>}
      <label className="flex flex-col gap-2 text-sm font-medium">{t('lists.addProduct', { list: list.name })}
        <select className="form-control" onChange={event => {
          const productId = event.target.value
          if (productId) void add({ variables: { listId: list.id, productId, quantity: 1 } }).catch(() => undefined)
          event.target.value = ''
        }}><option value="">{t('lists.chooseProduct')}</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select>
      </label>
      {!!list.items.length && <div className="mt-auto flex flex-col gap-2">
        {cartStoreId && !storesFor(list).some(store => store.id === cartStoreId) && <p role="status" className="text-sm">{t('lists.cartStoreBlocked', { store: cartStoreName ?? '' })}</p>}
        {cartStoreId && storesFor(list).some(store => store.id !== cartStoreId) && <p className="text-sm text-body">{t('lists.addSelectedStoreOnly')}</p>}
        <button type="button" className="btn-secondary" disabled={cartBusy} onClick={() => addList(list)}>{t('lists.addAll')}</button>
      </div>}
    </li>)}</ul>
    {cartFeedback === 'added' && <p role="status" className="notice notice-positive mt-4">{t('lists.added')}</p>}
    {cartFeedback === 'failed' && <p role="alert" className="notice notice-negative mt-4">{t('lists.cartError')}</p>}
    {cartFeedback === 'blocked' && <p role="alert" className="notice notice-negative mt-4">{t('lists.cartStoreBlocked', { store: cartStoreName ?? '' })}</p>}
    {storePicker && <Dialog labelledBy="list-store-heading" describedBy="list-store-text" initialFocus={closePicker} onCancel={() => setStorePicker(undefined)}>
      <h2 id="list-store-heading" className="text-title-small font-bold">{t('lists.chooseStore')}</h2>
      <p id="list-store-text" className="mt-2 text-body">{t('lists.addSelectedStoreOnly')}</p>
      <ul className="my-4 grid gap-2">{storesFor(storePicker).map(store => <li key={store.id}>
        <button type="button" disabled={cartBusy} className="flex min-h-14 w-full items-center justify-between rounded-2xl border border-control p-4 text-left font-medium hover:bg-canvas-soft" onClick={() => void addFromStore(storePicker, store.id)}>{store.name}<StoreIcon name="chevron-right" size={18} /></button>
      </li>)}</ul>
      <button ref={closePicker} type="button" className="btn-secondary w-full" onClick={() => setStorePicker(undefined)}>{t('common.cancel')}</button>
    </Dialog>}
    {deleting && <ConfirmDialog
      title={t('lists.confirmDeleteTitle', { list: deleting.name })}
      text={t('lists.confirmDelete')}
      confirmLabel={t('lists.delete')}
      cancelLabel={t('common.cancel')}
      busy={removing.loading}
      error={removing.error && t('lists.error')}
      onCancel={() => setDeleting(undefined)}
      onConfirm={() => void removeList({ variables: { id: deleting.id } }).then(() => setDeleting(undefined)).catch(() => undefined)}
    />}
  </section>
}
