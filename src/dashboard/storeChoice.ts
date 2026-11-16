export const ALL_STORES_PERMISSION = 'scope:all_stores'
/** Stored (and used as the option value) in place of a store id for "All stores". */
export const ALL_STORES_VALUE = '__all__'

export const storeChoiceKey = (userId: string) => `pickaroo.currentStore.${userId}`

export function readStoreChoice(userId: string | undefined): string | null {
  if (!userId) return null
  try {
    return window.localStorage.getItem(storeChoiceKey(userId))
  } catch {
    return null
  }
}

export function writeStoreChoice(userId: string, value: string): void {
  try {
    window.localStorage.setItem(storeChoiceKey(userId), value)
  } catch {
    // Storage unavailable: the choice lasts until reload.
  }
}
