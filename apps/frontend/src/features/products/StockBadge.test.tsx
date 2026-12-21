import { render, screen } from '@testing-library/react'
import { StockBadge } from './StockBadge'

describe('StockBadge', () => {
  it.each([
    [10, '10 disponibles'],
    [4, '4 disponibles'],
    [3, 'Últimas 3 unidades'],
    [1, 'Última unidad'],
    [0, 'Agotado'],
  ])('with %i units says "%s"', (available, text) => {
    render(<StockBadge available={available} />)

    expect(screen.getByText(text)).toBeInTheDocument()
  })
})
