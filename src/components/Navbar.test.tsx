import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { catalogHandlers } from '../test/fixtures'
import { mockMatchMedia } from '../test/matchMedia'
import { renderApp } from '../test/render'
import { server } from '../test/server'

const menuButton = () => screen.getByRole('button', { name: 'Menú' })
const menu = () => screen.queryByRole('navigation', { name: 'Navegación de tienda' })

describe('store header', () => {
  beforeEach(() => server.use(...catalogHandlers))

  it('shows its links, and no menu button, on a wide screen', async () => {
    renderApp('/')
    expect(await screen.findByRole('navigation', { name: 'Navegación de tienda' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Menú' })).not.toBeInTheDocument()
  })

  it('names every icon-only button for the eye too', async () => {
    renderApp('/')
    await screen.findByText('Manzanas Rojas')
    const header = within(screen.getByRole('banner'))
    for (const link of [header.getByRole('link', { name: 'Iniciar sesión' }), header.getByRole('link', { name: 'Favoritos' })]) {
      expect(link.parentElement).toHaveTextContent(link.getAttribute('aria-label')!)
      expect(link).not.toHaveAttribute('title')
    }
  })

  describe('on a phone', () => {
    let restore: () => void
    beforeEach(() => { restore = mockMatchMedia(() => false) })
    afterEach(() => restore())

    it('keeps the links in a menu that Escape closes, with the focus back on its button', async () => {
      const user = userEvent.setup()
      renderApp('/')
      await screen.findByText('Manzanas Rojas')
      expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
      expect(menu()).not.toBeInTheDocument()

      await user.click(menuButton())
      expect(menuButton()).toHaveAttribute('aria-expanded', 'true')
      const links = within(menu()!).getAllByRole('link')
      expect(links.map(link => link.textContent?.trim())).toEqual(['Categorías', 'Inicio', 'Tienda', 'Ofertas', 'Favoritos', 'Mis listas', 'Perfil', 'Entrega'])

      links[2].focus()
      await user.keyboard('{Escape}')
      expect(menu()).not.toBeInTheDocument()
      expect(menuButton()).toHaveAttribute('aria-expanded', 'false')
      expect(menuButton()).toHaveFocus()

      await user.click(menuButton())
      await user.click(menuButton())
      expect(menu()).not.toBeInTheDocument()
    })

    it('closes when one of its links is followed', async () => {
      const user = userEvent.setup()
      renderApp('/')
      await screen.findByText('Manzanas Rojas')
      await user.click(menuButton())
      await user.click(within(menu()!).getByRole('link', { name: 'Ofertas' }))
      expect(screen.getByTestId('location')).toHaveTextContent('collection=offers')
      expect(menu()).not.toBeInTheDocument()
    })
  })
})
