import { formatCop } from './money'

// Intl separates the symbol with a no-break space.
const plain = (text: string) => text.replace(/\s/g, ' ')

describe('formatCop', () => {
  it('formats whole pesos without decimals', () => {
    expect(plain(formatCop(25_000_000))).toBe('$ 250.000')
    expect(plain(formatCop(0))).toBe('$ 0')
  })

  it('shows the cents when there are any', () => {
    expect(plain(formatCop(123_450))).toBe('$ 1.234,50')
  })
})
