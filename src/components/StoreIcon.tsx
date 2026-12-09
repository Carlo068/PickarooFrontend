import type { ReactNode } from 'react'

export type StoreIconName =
  | 'apple'
  | 'arrow-right'
  | 'beef'
  | 'chevron-down'
  | 'chevron-left'
  | 'chevron-right'
  | 'heart'
  | 'leaf'
  | 'list'
  | 'map-pin'
  | 'menu'
  | 'minus'
  | 'moon'
  | 'package'
  | 'plus'
  | 'search'
  | 'shopping-cart'
  | 'sun'
  | 'truck'
  | 'user'
  | 'x'

const paths: Record<StoreIconName, ReactNode> = {
  apple: <><path d="M12 8c-1.8-2.4-5.7-1.8-7.2.5-2.4 3.7.2 10.6 3.3 12.3 1.5.8 2.6-.4 3.9-.4s2.4 1.2 3.9.4c3.1-1.7 5.7-8.6 3.3-12.3C17.7 6.2 13.8 5.6 12 8Z"/><path d="M12 8c-.2-3.2 1.8-5 4.8-5-.2 2.5-1.5 4.3-4.8 5Z"/><path d="M8 4c1.4.2 2.6.9 3.5 2"/></>,
  'arrow-right': <path d="M5 12h14m-6-6 6 6-6 6"/>,
  beef: <><path d="M20.8 10.2c1.2 2.7-.2 6.1-3.2 7.8-2.8 1.6-6.2 1.5-8.7-.1l-3.1 1.5a1.5 1.5 0 0 1-2-2l1.5-3.1c-1.6-2.5-1.7-5.9-.1-8.7 1.7-3 5.1-4.4 7.8-3.2 1.4.6 2.3 2 3.1 3.1s2.1 1.7 3.1 3.1Z"/><path d="M9 9h.01M14 13h.01M9 15h.01"/></>,
  'chevron-down': <path d="m6 9 6 6 6-6"/>,
  'chevron-left': <path d="m15 18-6-6 6-6"/>,
  'chevron-right': <path d="m9 18 6-6-6-6"/>,
  heart: <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z"/>,
  leaf: <><path d="M20.5 3.5C12 3.2 5.2 5 4 10.5c-.7 3.2 1.6 5.5 4.8 4.8 5.5-1.2 7.3-8 7-8.5-1 5-4.3 8.7-9.3 10.5"/><path d="M3 21c2.5-5 6.5-8.5 12-11"/></>,
  list: <><path d="M9 6h12M9 12h12M9 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/></>,
  'map-pin': <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
  menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
  minus: <path d="M5 12h14"/>,
  moon: <path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>,
  package: <><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="M3 8v9l9 5 9-5V8M12 13v9"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
  'shopping-cart': <><path d="M3 3h2l2.4 11.4a2 2 0 0 0 2 1.6h8.8a2 2 0 0 0 2-1.6L22 7H6"/><circle cx="10" cy="20" r="1"/><circle cx="18" cy="20" r="1"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,
  truck: <><path d="M3 6h11v12H3zM14 10h4l3 3v5h-7z"/><circle cx="7.5" cy="18" r="1.5"/><circle cx="17.5" cy="18" r="1.5"/></>,
  x: <path d="M18 6 6 18M6 6l12 12"/>,
  user: <><circle cx="12" cy="8" r="4"/><path d="M5 21v-1a7 7 0 0 1 14 0v1Z"/></>,
}

export function StoreIcon({ name, size = 18, className }: { name: StoreIconName; size?: number; className?: string }) {
  return <svg aria-hidden="true" className={className} data-icon={name} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">{paths[name]}</svg>
}

const categoryIcons: Record<string, StoreIconName> = {
  apple: 'apple', fruit: 'apple', fruits: 'apple', frutas: 'apple',
  beef: 'beef', meat: 'beef', ribeye: 'beef', carne: 'beef', carnes: 'beef',
  produce: 'leaf', vegetables: 'leaf', vegetable: 'leaf', verduras: 'leaf', vegetales: 'leaf',
  dairy: 'package', milk: 'package', lacteos: 'package', lácteos: 'package',
  bakery: 'package', bread: 'package', pan: 'package', pantry: 'package', despensa: 'package',
}

export function CategoryIcon({ value }: { value: string | null | undefined }) {
  const key = (value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase()
  return <StoreIcon name={categoryIcons[key] ?? 'package'} size={18} />
}
