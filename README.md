# Pickaroo Frontend

> **Taking over the project?** Start with the [handover](https://github.com/Carlo068/PickarooAPI/blob/main/docs/handover/HANDOVER.md) (kept in the PickarooAPI repository): how to run the backend, this dashboard and the Android app, the working rules, what is merged, what is in flight and what to do next.

Web client for Pickaroo, built with React 19, Vite, TypeScript and Tailwind CSS 4. It has two parts that talk to the same GraphQL gateway:

- `/` the public storefront (categories and products from the API).
- `/app` the admin dashboard (shell with a menu sidebar, store selector and placeholder screens). `/login` is the sign-in page.

Server state goes through Apollo Client, routing through React Router (a data router, `createBrowserRouter` + `RouterProvider`, because only it can block a navigation with `useBlocker`; `App` keeps its own `<Routes>` under one catch-all route), and text through react-i18next. There is no UI component library and no state library.

## Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Dev server on http://localhost:5173 |
| `npm run build` | Typecheck and production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript without emitting |
| `npm test` | Vitest, run once (jsdom, Testing Library, MSW mocks the GraphQL endpoint) |
| `npm run schema:sync` | Copy the API contract into `schema/api.graphql` |
| `npm run codegen` | Regenerate typed operations in `src/gql` |
| `npm run codegen:check` | Fail if `src/gql` is stale |

## Environment

Copy `.env.example` to `.env` to override defaults.

- `VITE_GRAPHQL_URL`: gateway endpoint. Defaults to `http://localhost:4000/`.

Start the backend from `PickarooAPI/` (`docker compose up -d`, then `npm run dev`). Without it the storefront shows an error state with a retry button.

## Schema sync and codegen

The GraphQL schema in `PickarooAPI/schema/api.graphql` is the contract. This repo keeps a committed copy in `schema/api.graphql`:

1. Run `npm run schema:sync` after the API schema changes (it fails clearly if the source file is missing; set `PICKAROO_SCHEMA_SOURCE` to point elsewhere).
2. Write queries with the `graphql()` helper from `src/gql` (see `src/graphql/operations.ts`).
3. Run `npm run codegen` and commit `schema/` together with the regenerated `src/gql/`. The app builds without running codegen, and `npm run codegen:check` fails when the generated files are out of date.

## Languages

The app is bilingual from the start: Spanish (`src/i18n/es.json`) and English (`src/i18n/en.json`).

- Every user-visible string goes through `t()`. Never hard-code text in components.
- Add every key to both files; a test fails if their keys differ.
- The language is the stored choice (localStorage `pickaroo.language`), then the browser language, then Spanish. The ES / EN switch persists the choice and updates `<html lang>` and the page title.
- Prices are MXN and formatted with `Intl.NumberFormat` for the active language.

## Auth

- `src/auth/tokenStorage.ts` is the only place that reads or writes the token and its expiry (now + `expiresIn`); the Apollo auth link sends `Authorization: Bearer <token>` only when one is stored. Nothing else is persisted.
- `src/auth/AuthProvider.tsx` owns the session: `useAuth()` gives `status` (`loading`, `signedOut`, `signedIn`), `user`, `access`, `menu`, `signIn` and `signOut`. On start with a stored token it restores the session with one `Session` query (`me`, `myAccess`, `myMenu`). `UNAUTHENTICATED` clears the token; a network or `SERVICE_UNAVAILABLE` failure keeps it and shows a retry. A token past its expiry is signed out without a request.
- The Apollo error link (`src/graphql/client.ts`) treats `UNAUTHENTICATED` from any operation as an expired session: it clears the token and the provider sends the user to `/login?next=<page>` with a one-time notice. `Login`, `Logout` and `Session` handle their own errors.
- `next` is followed only when it starts with a single `/` (no `//host`, no scheme). Without it, users with permissions go to `/app` and customers to `/`.
- `RequireAuth` guards `/app/*`; `RequirePermission` guards single screens. Both check `access.permissions`, never role names.
- `errorMessage(error)` (`src/graphql/errors.ts`) translates an Apollo error by `extensions.code` (`errors.<CODE>` in the i18n files); the API `message` is never shown.
- `menuRoute` and `menuTitle` (`src/auth/menu.ts`) map API menu paths to `/app` routes and titles to `menu.<id>` keys.

## Dashboard shell

- `src/dashboard/screens.ts` is the single list pairing each screen (menu id, API path) with its permission. `App.tsx` builds the guarded `/app/...` routes from it and the home cards filter it by `access.permissions`.
- The sidebar (`SidebarNav`) renders the user's API menu sorted by `order`, without the `tienda` group (the header links to the storefront). Below `md` it is a drawer opened from the header button (focus moves in and back, Escape and link clicks close it).
- `useCurrentStore()` gives `scope`: `{ kind: 'all' }`, `{ kind: 'store', id }` or `{ kind: 'none' }` (the user has no store), plus `loading` (an all-stores user's list is still loading: screens wait, and the saved store is kept meanwhile). Options are `access.stores`; with `scope:all_stores` the public `stores` query is used and "All stores" comes first. The choice is stored per user (`pickaroo.currentStore.<userId>`), and an unknown remembered store falls back to the first option.
- `.gitattributes` keeps `src/gql/**` and `schema/*.graphql` as LF so `npm run codegen:check` leaves a clean tree on Windows.
- `/app/sucursal/pedidos[/:id]` (`pages/dashboard/orders`) is the branch orders screen. Filters live in the URL (`status`, `mode`); "Activos" is one API request per open status merged newest first (`mergeStreams`); the list and an open order refresh every 10 s while the tab is visible. Allowed buttons come from one pure function, `availableActions` (`dashboard/orders/transitions.ts`); the API stays the authority.
- `/app/sucursal/inventario` (`pages/dashboard/inventory`) is the inventory screen, one store at a time: with `scope: all` it asks the admin to pick a store. Filters live in the URL (`category`, `q`, `low`, `sort`); products load 50 at a time with "Load more" and include inactive ones; low-stock and sort apply to the loaded rows. Stock is edited in place (`useStockEditor`: validated draft, one save per row, errors on the row, the edit kept on failure); `LOW_STOCK_THRESHOLD` (5) is the single low-stock constant. Leaving with unsaved edits is guarded by `components/UnsavedChangesGuard`: `beforeunload` for closing or reloading the tab, and a confirm dialog ("Stay" / "Leave without saving", Escape stays) for any in-app move to another path (sidebar and header links, the back button); changing a filter in the query string never asks. The unsaved banner sits in a live region that is always rendered at a fixed one-line height, so rows do not move when it appears, and it counts a draft as hidden by the filters only once the list has loaded. The packages panel is read-only.

## Store application (public)

`/registrar-tienda` (`pages/storeApplication`, logic in `src/storeApplication`) is the public, no-login form a business fills to sell on Pickaroo (API: "Alta de tiendas" in the PickarooAPI README).

- Steps: email and 6-digit code, business, legal representative, branches (1-20, weekly hours, pickup/delivery, health permit), bank (CLABE checked live; the bank name comes from the API after saving), employees (0-50), documents, review with the five consents (version from `consents.currentVersion`). `/registrar-tienda/estado` shows the status, history and requested changes; `/legal/<kind>` are placeholders until the legal texts are published (PIC-150).
- The draft token lives in sessionStorage only (`storeApplication/draftToken.ts`); nothing else is stored. Verifying the same email again resumes the same application.
- Leaving a step saves only what changed (`diffInput` in `storeApplication/form.ts`) and relies on the API's merge rules: absent keeps, null deletes, object sections merge one level, lists are replaced whole. The CLABE and ID number are write-only (the API answers the last 4 digits) and are sent only when typed. Removing a branch shifts the employees' branch indexes.
- `storeApplication/validation.ts` mirrors the API checks (RFC and CURP check digits, CLABE 3-7-1, postal code of the state, 10-digit phones, age 18+) with the API's paths and rule names, so client errors and `extensions.violations` (or `APPLICATION_INCOMPLETE` `fields`) show the same way: on the field, in a summary, with focus on the first.
- Documents (`storeApplication/uploads.ts`): request a ticket, POST the file straight to the storage with the ticket fields (the file goes under a neutral name: the original name is only shown locally), then confirm, retrying with backoff while the API answers `NOT_UPLOADED`.
