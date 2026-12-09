/** Moves the keyboard and the reading position to the main content of the page. */
export function focusMain(options?: FocusOptions) {
  const main = document.querySelector('main')
  if (!main) return
  main.tabIndex = -1
  main.focus(options)
}
