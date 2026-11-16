import type { TFunction } from 'i18next'

export interface MenuNode {
  id: string
  title: string
  order: number
  path?: string | null
  children?: MenuNode[]
}

/** Maps an API menu path (`/admin/catalogo`) to the dashboard route (`/app/admin/catalogo`); containers have no route. */
export function menuRoute(path: string | null | undefined): string | null {
  if (!path) return null
  return `/app${path.startsWith('/') ? path : `/${path}`}`
}

/** Translated by item id (`menu.<id>`), falling back to the API title for ids that are not translated yet. */
export function menuTitle(t: TFunction, item: Pick<MenuNode, 'id' | 'title'>): string {
  return t(`menu.${item.id}`, { defaultValue: item.title })
}
