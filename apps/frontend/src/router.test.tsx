import { RouterProvider, createMemoryHistory } from '@tanstack/react-router'
import { screen } from '@testing-library/react'
import { mockFetch } from '../test/fixtures/fetch'
import { renderWithStore } from '../test/fixtures/render'
import { getRouter } from './router'

describe('router', () => {
  it('renders the products screen at /', async () => {
    mockFetch({ body: [] })
    const router = getRouter()
    router.update({
      ...router.options,
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })

    renderWithStore(<RouterProvider router={router} />)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Productos' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('main')).toBeInTheDocument()
    expect(
      await screen.findByText('No hay productos a la venta por ahora.'),
    ).toBeInTheDocument()
  })
})
