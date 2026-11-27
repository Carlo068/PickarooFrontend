import { useMutation, useQuery } from '@apollo/client/react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AuthUser } from '../auth/AuthContext'
import type { StorefrontProductsQuery } from '../gql/graphql'
import { AddListProduct, CreateShopperList, DeleteShopperList, RemoveListProduct, ShopperListsQuery } from '../graphql/operations'

export function ShopperLists({ user, products }: { user: AuthUser; products: StorefrontProductsQuery['products'] }) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const lists = useQuery(ShopperListsQuery, { variables: { userId: user.id }, fetchPolicy: 'network-only' })
  const [create, creating] = useMutation(CreateShopperList, { refetchQueries: [ShopperListsQuery] })
  const [add] = useMutation(AddListProduct, { refetchQueries: [ShopperListsQuery] })
  const [remove] = useMutation(RemoveListProduct, { refetchQueries: [ShopperListsQuery] })
  const [removeList] = useMutation(DeleteShopperList, { refetchQueries: [ShopperListsQuery] })
  return <section id="listas" className="my-8 rounded-xl border border-(--pickaroo-border) bg-(--pickaroo-panel) p-5" aria-labelledby="lists-heading">
    <h2 id="lists-heading" className="text-xl font-bold">{t('lists.title')}</h2>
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
        return <li key={product?.id ?? item.package?.id} className="flex gap-3">
          <span>{product?.name ?? item.package?.name} × {item.quantity}</span>
          {product && <button onClick={() => void remove({ variables: { listId: list.id, productId: product.id } }).catch(() => undefined)}>{t('lists.remove')}</button>}
        </li>
      })}</ul>}
      <button onClick={() => void removeList({ variables: { id: list.id } }).catch(() => undefined)}>{t('lists.delete')}</button>
      <div className="mt-2 flex flex-wrap gap-2">{(lists.data?.shoppingLists ?? []).length > 0 && <select aria-label={t('lists.addProduct', { list: list.name })} onChange={event => {
        const productId = event.target.value
        if (productId) void add({ variables: { listId: list.id, productId, quantity: 1 } }).catch(() => undefined)
        event.target.value = ''
      }}><option value="">{t('lists.addProduct', { list: list.name })}</option>{products.map(product => <option key={product.id} value={product.id}>{product.name}</option>)}</select>}</div>
    </li>)}</ul>
  </section>
}
