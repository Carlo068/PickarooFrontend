/** Stands in for `matchMedia`, which jsdom lacks: `matches` says which queries hold. Returns how to undo it. */
export function mockMatchMedia(matches: (query: string) => boolean) {
  window.matchMedia = ((query: string) => ({
    matches: matches(query), media: query, addEventListener: () => undefined, removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia
  return () => {
    // @ts-expect-error restoring jsdom, which has no matchMedia
    delete window.matchMedia
  }
}
