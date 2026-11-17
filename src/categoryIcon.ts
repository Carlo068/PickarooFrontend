const FALLBACK = '✦'

// The API's Category.icon is an icon name, not a glyph.
const EMOJI_BY_NAME: Record<string, string> = {
  beef: '🥩',
  ribeye: '🥩',
  meat: '🥩',
  milk: '🥛',
  apple: '🍎',
  carrot: '🥕',
  'shopping-basket': '🧺',
  chicken: '🍗',
  fish: '🐟',
  bread: '🍞',
  cheese: '🧀',
  drinks: '🥤',
  fruit: '🍓',
  vegetables: '🥦',
  cleaning: '🧼',
  snacks: '🍿',
}

/** Emoji for a category icon name. Unknown or empty names get a neutral glyph; the raw name is never shown. */
export function categoryEmoji(name: string | null | undefined): string {
  return EMOJI_BY_NAME[(name ?? '').trim().toLowerCase()] ?? FALLBACK
}
