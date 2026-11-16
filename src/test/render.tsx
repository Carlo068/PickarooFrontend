import { ApolloProvider } from '@apollo/client/react'
import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import App from '../App'
import { createApolloClient } from '../graphql/client'
import LocationProbe from './LocationProbe'

export function renderApp(route = '/') {
  const client = createApolloClient('http://localhost:4000/')
  const result = render(
    <ApolloProvider client={client}>
      <MemoryRouter initialEntries={[route]}>
        <App />
        <LocationProbe />
      </MemoryRouter>
    </ApolloProvider>,
  )
  return { ...result, client }
}
