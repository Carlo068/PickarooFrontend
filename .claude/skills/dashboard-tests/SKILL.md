---
name: dashboard-tests
description: Run and check the Pickaroo web frontend (storefront and dashboard): automated checks plus a manual browser pass in both languages.
---

# Dashboard and storefront tests

Work from the `PickarooFrontend/` folder.

## Automated checks

Run all four and report the counts:

- `npm test` (Vitest, runs once; MSW mocks the gateway, no backend needed)
- `npm run lint`
- `npm run typecheck`
- `npm run build`

If you touched GraphQL operations or the schema copy, also run `npm run codegen:check`.

## Dev server

`npm run dev` serves http://localhost:5173. The backend (gateway at http://localhost:4000/) may be down; that is expected.

## Check by eye in the browser

1. Routes: `/` (storefront), `/login`, `/app` (dashboard placeholder), and any unknown path (not-found page).
2. Both languages: use the ES / EN switch; every visible text must change, with no leftover keys like `catalog.title`. Reload and confirm the choice persists, and `<html lang>` and the tab title follow it.
3. Narrow width 375px: no horizontal scroll on the page, the navbar wraps cleanly, the product grid shows one column (two at tablet width, three on desktop).
4. Console: open the console on each route and report any errors or warnings (a failed request to `localhost:4000` is expected when the backend is down).
5. Backend down: the catalog area must show the friendly error with a Retry button, never a blank page. With the backend up, products and category pills come from the API, and products without an image show a placeholder.
6. Local state: add-to-cart increments the counter, the heart toggles the favourites count, the dark mode toggle works, the banner rotates and its arrows work.
