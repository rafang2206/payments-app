import { render, screen } from '@testing-library/react'
import { Spinner } from './Spinner'

describe('Spinner', () => {
  it('announces the wait when it has a label', () => {
    render(<Spinner label="Cargando productos" />)

    expect(screen.getByRole('status')).toHaveTextContent('Cargando productos')
  })

  it('is hidden from screen readers without a label', () => {
    const { container } = render(<Spinner size="lg" />)

    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })
})
