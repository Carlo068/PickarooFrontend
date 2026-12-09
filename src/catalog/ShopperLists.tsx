import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AuthUser } from '../auth/AuthContext'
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
  return <section id="listas" className="my-8 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-5" aria-labelledby="lists-heading">
    <h2 id="lists-heading" className="text-xl font-semibold">{t('lists.title')}</h2>
    {lists.loading && <p role="status">{t('catalog.loading')}</p>}
    {(lists.error || creating.error) && <div role="alert">{t('lists.error')} <button onClick={() => void lists.refetch().catch(() => undefined)}>{t('catalog.retry')}</button></div>}
    {lists.data?.shoppingLists.length === 0 && <p>{t('lists.empty')}</p>}
    <form onSubmit={event => {
      event.preventDefault()
      const trimmed = name.trim()
      if (trimmed) void create({ variables: { input: { userId: user.id, name: trimmed } } }).then(() => setName('')).catch(() => undefined)
    }} className="flex flex-wrap gap-2">
      <label>{t('lists.name')} <input value={name} maxLength={80} onChange={event => setName(event.target.value)} /></label>
      <button disabled={creating.loading || !name.trim()}>{t('lists.create')}</button>
    </form>
    <ul>{lists.data?.shoppingLists.map(list => <li className="my-4 border-t py-3" key={list.id}>
      <h3 className="font-semibold">{list.name}</h3>
      {list.items.length === 0 ? <p>{t('lists.emptyItems')}</p> : <ul>{list.items.map(item => {
        const product = item.product
        const packageItem = item.package
        const catalogItem = product ?? packageItem
        return <li key={catalogItem?.id} className="flex gap-3">
          <span>{catalogItem?.name} × {item.quantity}{catalogItem && <small className="ml-2 text-(--pickaroo-muted)">· {catalogItem.store.name}</small>}</span>
          {product && <button onClick={() => void remove({ variables: { listId: list.id, productId: product.id } }).catch(() => undefined)}>{t('lists.remove')}</button>}
        </li>
      })}</ul>}
      <button onClick={() => void removeList({ variables: { id: list.id } }).catch(() => undefined)}>{t('lists.delete')}</button>
      <div className="mt-2 flex flex-wrap gap-2">{(lists.data?.shoppingLists ?? []).length > 0 && <select aria-label={t('lists.addProduct', { list: list.name })} onChange={event => {
        const productId = event.target.value
        if (productId) void add({ variables: { listId: list.id, productId, quantity: 1 } }).catch(() => undefined)
        event.target.value = ''
      }}><option value="">{t('lists.addProduct', { list: list.name })}</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select>}</div>
      {!!list.items.length && <div className="mt-3">
        {cartStoreId && !storesFor(list).some(store => store.id === cartStoreId) && <p role="status">{t('lists.cartStoreBlocked', { store: cartStoreName ?? '' })}</p>}
        {cartStoreId && storesFor(list).some(store => store.id !== cartStoreId) && <p className="text-sm text-(--pickaroo-muted)">{t('lists.addSelectedStoreOnly')}</p>}
        <button type="button" disabled={cartBusy} onClick={() => addList(list)}>{t('lists.addAll')}</button>
      </div>}
    </li>)}</ul>
    {cartFeedback === 'added' && <p role="status">{t('lists.added')}</p>}
    {cartFeedback === 'failed' && <p role="alert">{t('lists.cartError')}</p>}
    {cartFeedback === 'blocked' && <p role="alert">{t('lists.cartStoreBlocked', { store: cartStoreName ?? '' })}</p>}
    {storePicker && <div role="dialog" aria-modal="true" aria-labelledby="list-store-heading" className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl bg-(--pickaroo-panel) p-5 shadow-xl">
        <h3 id="list-store-heading" className="font-semibold">{t('lists.chooseStore')}</h3>
        <p>{t('lists.addSelectedStoreOnly')}</p>
        <ul className="my-3">{storesFor(storePicker).map(store => <li key={store.id}>
          <button type="button" disabled={cartBusy} className="w-full rounded-lg border p-3 text-left" onClick={() => void addFromStore(storePicker, store.id)}>{store.name}</button>
        </li>)}</ul>
        <button type="button" onClick={() => setStorePicker(undefined)}>{t('common.cancel')}</button>
      </div>
    </div>}
  </section>
}
