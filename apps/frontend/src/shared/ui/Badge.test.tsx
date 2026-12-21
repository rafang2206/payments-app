import { render, screen } from '@testing-library/react'
import { Badge } from './Badge'

describe('Badge', () => {
  it.each(['neutral', 'success', 'danger', 'warning', 'info'] as const)(
    'shows its text with the %s tone',
    (tone) => {
      render(<Badge tone={tone}>Aprobada</Badge>)

      expect(screen.getByText('Aprobada')).toBeInTheDocument()
    },
  )

  it('defaults to the neutral tone', () => {
    render(<Badge className="ml-2">Pendiente</Badge>)

    expect(screen.getByText('Pendiente')).toHaveClass('bg-line', 'ml-2')
  })
})
