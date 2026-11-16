# Pickaroo Frontend

Web client for Pickaroo, built with React 19, Vite, TypeScript and Tailwind CSS 4. It has two parts that talk to the same GraphQL gateway:

- `/` the public storefront (categories and products from the API).
- `/app` the admin dashboard (a placeholder shell for now). `/login` is the sign-in page (not wired yet).

Server state goes through Apollo Client, routing through React Router, and text through react-i18next. There is no UI component library and no state library.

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

`src/auth/tokenStorage.ts` is the only place that reads or writes the token; the Apollo auth link sends `Authorization: Bearer <token>` only when one is stored. Login and the route guard (`src/auth/RequireAuth.tsx`) are still placeholders.
