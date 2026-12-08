import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import { CatalogImage } from './CatalogImage'

function renderImage(imageUrl: string | null) {
  return render(<CatalogImage imageUrl={imageUrl} alt="Manzanas rojas" />)
}

it('shows the accessible image placeholder when the product has no image URL', () => {
  const { container } = renderImage(null)
  expect(screen.getByRole('img', { name: 'Manzanas rojas' })).toBeVisible()
  expect(container.querySelector('.catalog-image svg')).toBeInTheDocument()
})

it('replaces a failed remote image with the accessible placeholder', () => {
  renderImage('https://res.cloudinary.com/pickaroo/image/upload/apples.webp')
  fireEvent.error(screen.getByRole('img', { name: 'Manzanas rojas' }))
  expect(screen.getByRole('img', { name: 'Manzanas rojas' })).toBeVisible()
})
