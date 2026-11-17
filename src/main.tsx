import { ApolloProvider } from '@apollo/client/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import './index.css'
import App from './App.tsx'
import { createApolloClient } from './graphql/client'
import './i18n'

const client = createApolloClient()
// A data router (not `BrowserRouter`) because only it can block a navigation (`useBlocker`). `App` keeps its own `<Routes>`
// below the catch-all route.
const router = createBrowserRouter([{ path: '*', element: <App /> }])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ApolloProvider client={client}>
      <RouterProvider router={router} />
    </ApolloProvider>
  </StrictMode>,
)
