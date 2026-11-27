import { useState } from 'react'

function readFavorites(userId: string | undefined) {
  if (!userId) return []
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem('pickaroo.favorites.' + userId) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

export function useFavorites(userId: string | undefined) {
  const [state, setState] = useState(() => ({ userId, favorites: readFavorites(userId) }))
  const favorites = state.userId === userId ? state.favorites : readFavorites(userId)
  function toggle(id: string) {
    setState(current => {
      const items = current.userId === userId ? current.favorites : readFavorites(userId)
      const next = items.includes(id) ? items.filter(value => value !== id) : [...items, id]
      if (userId) localStorage.setItem('pickaroo.favorites.' + userId, JSON.stringify(next))
      return { userId, favorites: next }
    })
  }
  return { favorites, toggle }
}
