import { render, screen } from '@testing-library/react'
import { CardBrandLogo } from './CardBrandLogo'

describe('CardBrandLogo', () => {
  it.each([
    ['VISA', 'VISA'],
    ['MASTERCARD', 'Mastercard'],
  ] as const)('shows the %s mark', (brand, name) => {
    render(<CardBrandLogo brand={brand} />)

    expect(screen.getByRole('img', { name })).toBeInTheDocument()
  })

  it('shows a generic, decorative card while the brand is unknown', () => {
    const { container } = render(<CardBrandLogo brand={null} />)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(container.querySelector('svg')).toHaveAttribute(
      'aria-hidden',
      'true',
    )
  })
})
