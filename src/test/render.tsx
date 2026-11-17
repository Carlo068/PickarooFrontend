import { ApolloProvider } from '@apollo/client/react'
import { render } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import App from '../App'
import { createApolloClient } from '../graphql/client'
import LocationProbe from './LocationProbe'

/** Renders the app on a memory data router (the same kind as production, so `useBlocker` works). `router` is returned to drive history. */
export function renderApp(route = '/') {
  const client = createApolloClient('http://localhost:4000/')
  const router = createMemoryRouter(
    [{ path: '*', element: <><App /><LocationProbe /></> }],
    { initialEntries: [route] },
  )
  const result = render(
    <ApolloProvider client={client}>
      <RouterProvider router={router} />
    </ApolloProvider>,
  )
  return { ...result, client, router }
}
